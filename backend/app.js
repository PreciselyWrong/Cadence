require('dotenv').config();
const express = require('express');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const pinoHttp = require('pino-http');
const session = require('express-session');
const SequelizeStore = require('connect-session-sequelize')(session.Store);
const { sequelize } = require('./models');
const {
    initializeTelegramPolling,
} = require('./modules/telegram/telegramInitializer');
const taskScheduler = require('./modules/tasks/taskScheduler');
const { initializeEmailService } = require('./services/emailService');
const { setConfig, getConfig } = require('./config/config');
const { staticCacheControl } = require('./utils/staticCache');
const config = getConfig();
const distIndexPath = path.join(__dirname, 'dist', 'index.html');
const serveFromDist = config.production || fs.existsSync(distIndexPath);
const API_VERSION = process.env.API_VERSION || 'v1';
const API_BASE_PATH = `/api/${API_VERSION}`;

const app = express();

if (config.trustProxy !== false) {
    app.set('trust proxy', config.trustProxy);
    console.log(`[Trust Proxy] Enabled with value:`, config.trustProxy);
} else {
    console.log(`[Trust Proxy] Disabled (value: false)`);
}

console.log(`[Trust Proxy] Express setting confirmed:`, app.get('trust proxy'));

// Session store
const sessionStore = new SequelizeStore({
    db: sequelize,
});

// Browsers read a backslash in an http(s) URL as a slash, so a path like
// /\evil.example can come back in a redirect as a link to another host
// (GHSA-m2j3-rgfr-57pq). No route uses one, so refuse them outright.
app.use((req, res, next) => {
    const pathname = req.originalUrl.split('?')[0];
    if (/\\|%5c/i.test(pathname)) {
        return res.status(400).send('Bad Request');
    }
    return next();
});

// Middlewares
app.use(
    helmet({
        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                // challenges.cloudflare.com is Turnstile, the captcha on the
                // public forms; harmless to allow when it is not configured
                scriptSrc: [
                    "'self'",
                    "'unsafe-inline'",
                    "'unsafe-eval'",
                    'https://challenges.cloudflare.com',
                    // Paddle.js, the checkout overlay of hosted billing
                    'https://cdn.paddle.com',
                ],
                styleSrc: [
                    "'self'",
                    "'unsafe-inline'",
                    'https://cdn.paddle.com',
                ],
                imgSrc: ["'self'", 'data:', 'https:'],
                connectSrc: [
                    "'self'",
                    'https://checkout-service.paddle.com',
                    'https://sandbox-checkout-service.paddle.com',
                ],
                fontSrc: ["'self'"],
                objectSrc: ["'none'"],
                mediaSrc: ["'self'"],
                // youtube-nocookie.com plays the welcome video on the
                // starter picker
                frameSrc: [
                    "'self'",
                    'https://challenges.cloudflare.com',
                    'https://www.youtube-nocookie.com',
                    'https://buy.paddle.com',
                    'https://sandbox-buy.paddle.com',
                ],
                upgradeInsecureRequests:
                    process.env.UPGRADE_INSECURE_REQUESTS === 'true'
                        ? []
                        : null,
            },
        },
        hsts:
            config.production && process.env.DISABLE_HSTS !== 'true'
                ? {
                      maxAge: 31536000,
                      includeSubDomains: true,
                      preload: true,
                  }
                : false,
    })
);
app.use(
    compression({
        filter: (req, res) => {
            if (
                req.path.startsWith('/caldav/') ||
                req.path.startsWith('/.well-known/caldav') ||
                (req.method === 'PROPFIND' &&
                    (req.path === '/' || req.path === '/principals/'))
            ) {
                return false;
            }
            return compression.filter(req, res);
        },
    })
);
// Structured request log. Health probes are skipped so a 60-second
// container healthcheck does not write a line forever.
const { logger, stripQuery } = require('./services/logService');
app.use(
    pinoHttp({
        logger,
        autoLogging: {
            ignore: (req) => /\/api(\/v\d+)?\/health(\/|$)/.test(req.url),
        },
        customLogLevel: (req, res, err) => {
            if (err || res.statusCode >= 500) return 'error';
            if (res.statusCode >= 400) return 'warn';
            return 'info';
        },
        serializers: {
            req: (req) => ({
                id: req.id,
                method: req.method,
                url: stripQuery(req.url),
                remoteAddress: req.remoteAddress,
            }),
            res: (res) => ({ statusCode: res.statusCode }),
        },
    })
);

// CORS configuration
app.use(
    cors({
        origin: config.allowedOrigins,
        credentials: true,
        methods: [
            'GET',
            'POST',
            'PUT',
            'PATCH',
            'DELETE',
            'OPTIONS',
            'PROPFIND',
            'REPORT',
        ],
        allowedHeaders: [
            'Authorization',
            'Content-Type',
            'Accept',
            'X-Requested-With',
            'x-csrf-token',
            'Depth',
            'If-Match',
            'If-None-Match',
        ],
        exposedHeaders: ['Content-Type', 'ETag', 'DAV', 'Allow'],
        maxAge: 1728000,
        preflightContinue: true,
    })
);

// Stripe webhook: raw body, before JSON parsing, sessions, CSRF and rate
// limiting. The signature is the authentication.
const billingModule = require('./modules/billing');
['/api', API_BASE_PATH].forEach((base) => {
    app.post(`${base}/billing/webhook`, billingModule.webhookHandler());
});
// Paddle's default payment link (pay an invoice, replace a failed card).
app.get('/billing/pay', billingModule.payPage);

// Gitea/GitHub push webhook of a TODO.md repository: raw body, before JSON
// parsing and authentication. The HMAC signature is the authentication.
const todoMdWebhook = require('./modules/todo-md/webhook');
['/api', API_BASE_PATH].forEach((base) => {
    app.post(
        `${base}/todo-md/webhook/:slug`,
        express.raw({ type: '*/*', limit: '1mb' }),
        todoMdWebhook.handler()
    );
});

// Body parsing (skip for CalDAV routes which need raw body access)
app.use((req, res, next) => {
    const isCalDAVPath =
        req.path.startsWith('/caldav/') ||
        req.path.startsWith('/.well-known/caldav');

    if (isCalDAVPath) {
        return next();
    }

    express.json({ limit: `${config.fileUploadLimitMB}mb` })(req, res, next);
});

app.use((req, res, next) => {
    const isCalDAVPath =
        req.path.startsWith('/caldav/') ||
        req.path.startsWith('/.well-known/caldav');

    if (isCalDAVPath) {
        return next();
    }

    express.urlencoded({
        extended: true,
        limit: `${config.fileUploadLimitMB}mb`,
    })(req, res, next);
});

// Past this point a request can be refused before its body has been read (the
// auth guard, a rate limiter, a feature gate). Ending the response then tears
// the socket down under a client that is still uploading, which reaches it as
// ECONNRESET rather than the refusal we sent - see drainRequestBody.js. It sits
// after the parsers, so a JSON or urlencoded body has already been consumed and
// the response is untouched.
const drainRequestBody = require('./middleware/drainRequestBody');
app.use(drainRequestBody({ maxBytes: config.fileUploadLimitMB * 1024 * 1024 }));

// RFC 9728 - Protected Resource Metadata (no auth required)
const oauthRoutes = require('./modules/oauth/routes');
app.use(oauthRoutes);

// Resolves the session cookie's `secure` flag. Defaults to 'auto' (express-session
// sets it based on the request's protocol, respecting `trust proxy`), so cookies are
// sent over HTTPS-only whenever the connection actually is HTTPS. COOKIE_SECURE=false
// is an explicit, documented opt-out (see backend/.env.example) for self-hosted
// deployments that run over plain HTTP with no reverse-proxy TLS termination; it is
// never the default.
// lgtm[js/clear-text-cookie] - secure defaults to 'auto'/true; COOKIE_SECURE=false
// requires explicit deployer opt-in and is logged loudly in production.
function resolveCookieSecure() {
    if (process.env.COOKIE_SECURE === 'false') {
        if (config.production) {
            console.warn(
                '[Security] COOKIE_SECURE=false in production — session cookies will be ' +
                    'sent over plain HTTP. Only use this for deployments with no TLS ' +
                    '(e.g. local networks). See backend/.env.example.'
            );
        }
        return false;
    }
    if (process.env.COOKIE_SECURE === 'true') {
        return true;
    }
    return 'auto';
}

// Session configuration
const sessionMiddleware = session({
    secret: config.secret,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: resolveCookieSecure(),
        maxAge: 2592000000, // 30 days
        sameSite: 'lax',
    },
});
app.use(sessionMiddleware);

// CalDAV routes (registered after session middleware to support session-based auth for API routes)
const caldavRoutes = require('./modules/caldav/routes');
app.use(caldavRoutes);

// CSRF protection using lusca (CodeQL recommended library).
// Only applies to session-authenticated state-changing requests (POST/PUT/PATCH/DELETE).
// CSRF protects against cross-site requests that hijack an existing browser session;
// unauthenticated requests and Bearer-token requests have no session to hijack.
const lusca = require('lusca');
const { csrfMiddleware, needsCsrf } = require('./middleware/csrf');

app.use((req, res, next) => {
    const isTest = process.env.NODE_ENV === 'test';

    if (!isTest && needsCsrf(req)) {
        return csrfMiddleware(req, res, next);
    }
    return next();
});

// Counts page views for the admin dashboard. Before the host switches so the
// marketing and blog hosts are seen too; it only looks at the finished
// response, so it cannot change what is served.
app.use(require('./services/visitService').track());

// Marketing page for the hostnames in CADENCE_LANDING_HOSTS. A no-op unless
// that variable is set, so a self-hosted instance never sees it. It sits
// before the static handlers because the landing hosts must not serve the
// app shell at '/'.
const landingModule = require('./modules/landing');
app.use(landingModule.hostSwitch(config.landing));

// On the app host itself, once those marketing hosts are set: a plain
// robots.txt and a noindex header on everything but sign-in and sign-up.
app.use(landingModule.appHostRobots(config.landing));

// The blog at the root of the hostnames in CADENCE_BLOG_HOSTS. Also a no-op
// unless set; it serves the app shell marked as the blog, so it sits before
// the static handlers for the same reason.
const blogModule = require('./modules/blog');
app.use(
    blogModule.hostSwitch({
        shellPath: () =>
            serveFromDist
                ? distIndexPath
                : path.join(__dirname, '../public', 'index.html'),
        cacheShell: config.production,
    })
);

// Static files. Webpack output is content-hashed, so the bundles can be
// cached for a year; the shell (index.html) and the service worker must
// always be revalidated or a deploy would never reach returning visitors.
if (serveFromDist) {
    app.use(
        express.static(path.join(__dirname, 'dist'), {
            index: false,
            redirect: false,
            maxAge: '1y',
            immutable: true,
            setHeaders: (res, filePath) => {
                const rel = filePath.slice(path.join(__dirname, 'dist').length);
                const cacheControl = staticCacheControl(rel);
                if (cacheControl) res.setHeader('Cache-Control', cacheControl);
            },
        })
    );
} else {
    app.use(express.static('public', { redirect: false }));
}

// Serve locales
if (serveFromDist) {
    app.use(
        '/locales',
        express.static(path.join(__dirname, 'dist/locales'), {
            redirect: false,
        })
    );
} else {
    app.use(
        '/locales',
        express.static(path.join(__dirname, '../public/locales'), {
            redirect: false,
        })
    );
}

// Authentication middleware
const { requireAuth, requireConnectorToken } = require('./middleware/auth');
const offlineReplay = require('./middleware/offlineReplay');
const idempotency = require('./middleware/idempotency');
const { requireSubscription } = require('./middleware/entitlements');
const { uploadsAccessControl } = require('./middleware/uploadsAccess');
const { INLINE_SAFE_EXTENSIONS } = require('./utils/attachment-utils');

// Serve uploaded files - requires authentication so attachments (which may
// include private task/project data) aren't readable by anyone who guesses
// or obtains a URL (GHSA-x24w-9w59-wqhq), and requires the requesting user
// to have read access to the specific task/project the file belongs to, so
// one authenticated user can't read another user's files by guessing a
// filename (GHSA-49fc-pf7x-cj8x). nosniff stops the browser from ignoring
// the declared Content-Type and guessing a different one to render.
// Files whose extension isn't in the inline-safe allowlist are forced to
// download rather than render, so a browser navigating directly to a file
// can't execute it as a top-level document - this covers any file whose
// extension predates a MIME allow-list change, regardless of what the DB
// thinks its type is (GHSA-43p8-ch4p-gqg4).
const { uploadsLimiter } = require('./middleware/rateLimiter');
const registerUploadsStatic = (basePath) => {
    app.use(
        `${basePath}/uploads`,
        uploadsLimiter,
        requireAuth,
        uploadsAccessControl,
        express.static(config.uploadPath, {
            redirect: false,
            setHeaders: (res, filePath) => {
                res.setHeader('X-Content-Type-Options', 'nosniff');
                const ext = path.extname(filePath).toLowerCase();
                if (!INLINE_SAFE_EXTENSIONS.has(ext)) {
                    res.setHeader('Content-Disposition', 'attachment');
                }
            },
        })
    );
};

registerUploadsStatic('/api');
if (API_VERSION && API_BASE_PATH !== '/api') {
    registerUploadsStatic(API_BASE_PATH);
}
const { logError } = require('./services/logService');

// Rate limiting middleware
const {
    apiLimiter,
    signInPageLimiter,
    authenticatedApiLimiter,
    bearerFailureLimiter,
    connectorBearerFailureLimiter,
} = require('./middleware/rateLimiter');

// Error handler for modular architecture
const errorHandler = require('./shared/middleware/errorHandler');

// Modular routes
const adminModule = require('./modules/admin');
const areasModule = require('./modules/areas');
const goalsModule = require('./modules/goals');
const dailyPlanModule = require('./modules/daily-plan');
const onboardingModule = require('./modules/onboarding');
const calendarFeedsModule = require('./modules/calendar-feeds');
const googleSyncModule = require('./modules/google-sync');
const todoMdModule = require('./modules/todo-md');
const taskFeedModule = require('./modules/task-feed');
const holidaysModule = require('./modules/holidays');
const focusSessionsModule = require('./modules/focus-sessions');
const reviewModule = require('./modules/review');
const authModule = require('./modules/auth');
const backupModule = require('./modules/backup');
const featureFlagsModule = require('./modules/feature-flags');
const demoModule = require('./modules/demo');
const habitsModule = require('./modules/habits');
const syncModule = require('./modules/sync');
const inboxModule = require('./modules/inbox');
const notesModule = require('./modules/notes');
const notificationsModule = require('./modules/notifications');
const projectsModule = require('./modules/projects');
const projectSectionsModule = require('./modules/project-sections');
const quotesModule = require('./modules/quotes');
const searchModule = require('./modules/search');
const sharesModule = require('./modules/shares');
const tagsModule = require('./modules/tags');
const tasksModule = require('./modules/tasks');
const commentsModule = require('./modules/comments');
const telegramModule = require('./modules/telegram');
const urlModule = require('./modules/url');
const linksModule = require('./modules/links');
const triageModule = require('./modules/triage');
const decisionsModule = require('./modules/decisions');
const proposalsModule = require('./modules/proposals');
const contentLinksModule = require('./modules/content-links');
const autoClassifyModule = require('./modules/auto-classify');
const breakdownModule = require('./modules/breakdown');
const usersModule = require('./modules/users');
const viewsModule = require('./modules/views');
const mcpModule = require('./modules/mcp');
const oidcModule = require('./modules/oidc');
const aiAssistantModule = require('./modules/ai-assistant');
const adminAiUsageModule = require('./modules/admin-ai-usage');
const peopleModule = require('./modules/people');
const membersModule = require('./modules/members');
const templatesModule = require('./modules/templates');
const reportsModule = require('./modules/reports');
const everyoneModule = require('./modules/everyone');
const roadmapModule = require('./modules/roadmap');
const groupsModule = require('./modules/groups');
const feedbackModule = require('./modules/feedback');
const pushModule = require('./modules/push');
const appriseModule = require('./modules/apprise');
const webhooksModule = require('./modules/webhooks');
const spreadsheetsModule = require('./modules/spreadsheets');
const mfaModule = require('./modules/mfa');
const agentsModule = require('./modules/agents');
const pluginsModule = require('./modules/plugins');

// Swagger documentation - enabled by default, protected by authentication
// Mounted on /api-docs to avoid conflicts with API routes
if (config.swagger.enabled) {
    const swaggerUi = require('swagger-ui-express');
    const swaggerSpec = require('./config/swagger');

    const swaggerUiOptions = {
        customSiteTitle: 'Cadence API Documentation',
        customfavIcon: '/favicon.ico',
        customCss: '.swagger-ui .topbar { display: none }',
        swaggerOptions: {
            url: '/api-docs/swagger.json',
        },
    };
    // Expose on /api-docs, protected by authentication
    const { authFailureLimiter } = require('./middleware/rateLimiter');
    app.use('/api-docs', authFailureLimiter, requireAuth, swaggerUi.serve);
    app.get(
        '/api-docs/swagger.json',
        authFailureLimiter,
        requireAuth,
        (req, res) => res.json(swaggerSpec)
    );
    app.get(
        '/api-docs',
        authFailureLimiter,
        requireAuth,
        swaggerUi.serveFiles(swaggerSpec, swaggerUiOptions),
        swaggerUi.setup(swaggerSpec, swaggerUiOptions)
    );
}

// Health checks come before auth and before the rate limiters, so an uptime
// monitor never eats into the unauthenticated request budget.
// /health is liveness (process is up); /health/ready also checks the
// database and the migration state and is what a load balancer should use.
const { readiness } = require('./services/healthService');
const registerHealthCheck = (basePath) => {
    app.get(`${basePath}/health`, (req, res) => {
        const body = {
            status: 'ok',
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
        };
        // Deployment details stay internal on a public instance
        if (!config.hosted?.enabled) {
            body.environment = config.environment;
            body.trustProxy = config.trustProxy;
        }
        res.status(200).json(body);
    });

    // Anyone can call this, so the body carries only the outcome. The
    // database error text and the names of pending migrations go to the log.
    app.get(`${basePath}/health/ready`, async (req, res) => {
        const report = await readiness();
        if (report.status === 'error') {
            logger.error({ err: report.error }, 'Readiness check failed');
        } else if (report.pendingMigrations.length > 0) {
            logger.warn(
                { pendingMigrations: report.pendingMigrations },
                'Readiness check found pending migrations'
            );
        }
        const body = {
            status: report.status,
            database: report.database,
            timestamp: new Date().toISOString(),
        };
        if (report.status !== 'error') {
            body.databaseLatencyMs = report.databaseLatencyMs;
            body.pendingMigrationCount = report.pendingMigrations.length;
        }
        res.status(report.status === 'error' ? 503 : 200).json(body);
    });
};

const healthPaths = new Set(['/api']);
if (API_VERSION && API_BASE_PATH !== '/api') {
    healthPaths.add(API_BASE_PATH);
}
healthPaths.forEach(registerHealthCheck);

// Apply rate limiting to API routes
// Use both limiters: apiLimiter for unauthenticated, authenticatedApiLimiter for authenticated
// Each has skip logic to handle their specific use case
const registerRateLimiting = (basePath) => {
    app.use(basePath, bearerFailureLimiter);
    app.use(basePath, apiLimiter);
    app.use(basePath, signInPageLimiter);
    app.use(basePath, authenticatedApiLimiter);
};

// The web app calls /api while versioned clients call /api/v1, and routes are
// served under both, so both need the limiters.
registerRateLimiting('/api');
if (API_VERSION && API_BASE_PATH !== '/api') {
    registerRateLimiting(API_BASE_PATH);
}

const registerApiRoutes = (basePath) => {
    app.use(basePath, authModule.routes);
    app.use(basePath, mfaModule.publicRoutes);
    app.use(basePath, featureFlagsModule.routes);
    app.use(basePath, demoModule.routes);
    app.use(`${basePath}/oidc`, oidcModule.routes);
    // Public note links: reachable without signing in
    app.use(basePath, notesModule.publicRoutes);
    app.use(basePath, blogModule.routes);
    // Task feed (.ics): the secret address is the key
    app.use(basePath, taskFeedModule.publicRoutes);
    app.use(basePath, googleSyncModule.publicRoutes);

    app.use(basePath, requireAuth);
    // Writes the web UI made offline and replays now (docs/fork/WEB-OFFLINE.md).
    app.use(basePath, offlineReplay);
    app.use(basePath, idempotency.forWrites);
    // Instances that sell access close everything past this point until the
    // account has a subscription; billing, the profile and data export stay
    // open. A no-op unless CADENCE_REQUIRE_SUBSCRIPTION is set.
    app.use(basePath, requireSubscription);
    app.use(basePath, tasksModule.routes);
    app.use(basePath, commentsModule.routes);
    app.use(basePath, habitsModule.cadenceRoutes);
    app.use(basePath, syncModule.routes);
    app.use(basePath, projectsModule.routes);
    app.use(basePath, projectSectionsModule.routes);
    app.use(basePath, adminModule.routes);
    app.use(basePath, sharesModule.routes);
    app.use(basePath, areasModule.routes);
    app.use(basePath, goalsModule.routes);
    app.use(basePath, dailyPlanModule.routes);
    app.use(basePath, onboardingModule.routes);
    app.use(basePath, calendarFeedsModule.routes);
    app.use(basePath, googleSyncModule.routes);
    app.use(basePath, todoMdModule.routes);
    app.use(basePath, taskFeedModule.routes);
    app.use(basePath, holidaysModule.routes);
    app.use(basePath, focusSessionsModule.routes);
    app.use(basePath, reviewModule.routes);
    app.use(basePath, notesModule.routes);
    app.use(basePath, tagsModule.routes);
    app.use(basePath, usersModule.routes);
    app.use(basePath, inboxModule.routes);
    app.use(basePath, urlModule.routes);
    app.use(basePath, linksModule.routes);
    app.use(basePath, triageModule.routes);
    app.use(basePath, decisionsModule.routes);
    app.use(basePath, proposalsModule.routes);
    app.use(basePath, contentLinksModule.routes);
    app.use(basePath, autoClassifyModule.routes);
    app.use(basePath, breakdownModule.routes);
    app.use(basePath, telegramModule.routes);
    app.use(basePath, quotesModule.routes);
    app.use(basePath, backupModule.routes);
    app.use(basePath, billingModule.routes);
    app.use(basePath, searchModule.routes);
    app.use(basePath, viewsModule.routes);
    app.use(basePath, notificationsModule.routes);
    app.use(basePath, mcpModule.routes);
    app.use(basePath, aiAssistantModule.routes);
    app.use(basePath, adminAiUsageModule.routes);
    app.use(basePath, peopleModule.routes);
    app.use(basePath, membersModule.routes);
    app.use(basePath, templatesModule.routes);
    app.use(basePath, reportsModule.routes);
    app.use(basePath, everyoneModule.routes);
    app.use(basePath, roadmapModule.routes);
    app.use(basePath, groupsModule.routes);
    app.use(basePath, feedbackModule.routes);
    app.use(basePath, pushModule.routes);
    app.use(basePath, appriseModule.routes);
    app.use(basePath, webhooksModule.routes);
    app.use(basePath, spreadsheetsModule.routes);
    app.use(basePath, mfaModule.routes);
    app.use(basePath, agentsModule.routes);
    app.use(basePath, pluginsModule.routes);
};

// Register routes at both /api and /api/v1 (if versioned) to maintain backwards compatibility
// The requireAuth middleware is applied once per base path, preventing the auth loop
const routeBases = new Set(['/api']);
if (API_VERSION && API_BASE_PATH !== '/api') {
    routeBases.add(API_BASE_PATH);
}
routeBases.forEach(registerApiRoutes);

// The MCP endpoint at the root, the one path a tunnel exposes for remote
// connectors such as claude.ai (docs/38-remote-mcp.md). Same limiters and
// handlers as /api/mcp, but only connector tokens get in. The transport is
// stateless, so there is no SSE stream to open or session to delete:
// anything but POST gets a 405 rather than the web app.
app.post(
    '/mcp',
    oauthRoutes.onlyWhenEnabled,
    connectorBearerFailureLimiter,
    authenticatedApiLimiter,
    requireAuth,
    requireConnectorToken,
    requireSubscription,
    ...mcpModule.routes.protocolHandlers
);
app.all('/mcp', oauthRoutes.onlyWhenEnabled, (req, res) => {
    res.set('Allow', 'POST').status(405).json({ error: 'Method not allowed' });
});

// Public privacy policy, linked from Google's OAuth consent screen. It needs
// its own route: the SPA fallback would answer with the app shell.
app.get('/privacy', (req, res) => {
    res.sendFile(
        serveFromDist
            ? path.join(__dirname, 'dist', 'privacy.html')
            : path.join(__dirname, '../public', 'privacy.html')
    );
});

// SPA fallback
app.get('*', (req, res) => {
    if (
        !req.path.startsWith('/api/') &&
        !req.path.match(/\.(js|css|png|jpg|jpeg|gif|ico|svg)$/)
    ) {
        if (serveFromDist) {
            res.setHeader('Cache-Control', 'no-cache');
            res.sendFile(path.join(__dirname, 'dist', 'index.html'));
        } else {
            res.sendFile(path.join(__dirname, '../public', 'index.html'));
        }
    } else {
        res.status(404).json({
            error: 'Not Found',
            message: 'The requested resource could not be found.',
        });
    }
});

// Error handling middleware (handles AppError and Sequelize errors)
app.use(errorHandler);

// Initialize database and start server
async function startServer() {
    try {
        // Create session store table
        await sessionStore.sync();

        // Initialize email service
        initializeEmailService();

        // Initialize Telegram polling after database is ready
        await initializeTelegramPolling();

        // Initialize task scheduler
        await taskScheduler.initialize();

        // Daily compaction of the offline sync journal
        syncModule.compaction.initialize();

        // Links still waiting for their page metadata.
        await linksModule.jobs.initialize();

        // New tasks, notes and links classified from the sync journal.
        autoClassifyModule.worker.install(require('./models'));
        autoClassifyModule.worker.initialize();

        // Plugins left on at the last shutdown (off without CADENCE_PLUGINS_DIR).
        // A broken plugin never stops the server.
        await pluginsModule.registry.start().catch((error) => {
            logError('Failed to start plugins:', error);
        });

        // Initialize CalDAV sync scheduler
        const caldavSyncScheduler = require('./modules/caldav/services/sync-scheduler');
        await caldavSyncScheduler.initialize();

        // Google Calendar / Google Tasks two-way sync (fork)
        if (!config.disableScheduler) googleSyncModule.scheduler.initialize();

        // Projects mirrored from TODO.md files (off without CADENCE_TODO_ROOT)
        if (!config.disableScheduler) todoMdModule.watcher.start();

        // Public demo sandbox: make sure it exists, then wipe it on a timer.
        // withJobLock inside resetDemo keeps one worker doing it.
        if (demoModule.service.isDemoEnabled()) {
            await demoModule.service.ensureDemoUser();
            if (!config.disableScheduler) {
                const everyMs =
                    Math.max(5, config.demo.resetMinutes) * 60 * 1000;
                setInterval(() => {
                    demoModule.service
                        .resetDemo()
                        .catch((error) =>
                            console.error('Demo reset failed:', error)
                        );
                }, everyMs).unref();
            }
        }

        // Validate authentication configuration
        const { validateAuthConfiguration } = require('./config/authConfig');
        await validateAuthConfiguration();

        // A hosted instance must not come up half-configured
        const { assertHostedConfig } = require('./config/hostedConfig');
        assertHostedConfig();
        billingModule.billingService.validateConfig();

        // A hosted instance puts every customer and its members into an
        // account (a no-op once done, and on a self-hosted instance).
        try {
            const placed =
                await require('./services/accountsService').backfill();
            if (placed.users || placed.groups) {
                console.log(
                    `Accounts: placed ${placed.users} users and ${placed.groups} groups`
                );
            }
        } catch (error) {
            console.error('Could not place users into accounts:', error);
        }

        // Habits stored as tasks become Cadence habits, once and without
        // touching the originals (docs/21-habits.md). Set
        // CADENCE_SKIP_LEGACY_HABIT_IMPORT=true to leave them alone.
        if (process.env.CADENCE_SKIP_LEGACY_HABIT_IMPORT !== 'true') {
            try {
                const imported =
                    await require('./modules/habits/cadence/operations/importLegacy').importAllLegacyHabits();
                if (imported.imported > 0) {
                    console.log(
                        `Cadence habits: imported ${imported.imported} habits of ${imported.users} users`
                    );
                }
            } catch (error) {
                console.error('Could not import legacy habits:', error);
            }
        }

        // Project orders saved per user move onto the synced task order
        // (docs/fork/DECISIONS.md); a no-op once done.
        try {
            const moved =
                await require('./modules/tasks/order/service').moveProjectOrders();
            if (moved.projects > 0) {
                console.log(
                    `Task order: moved the saved order of ${moved.projects} projects onto their tasks`
                );
            }
        } catch (error) {
            console.error('Could not move project task orders:', error);
        }

        const server = app.listen(config.port, config.host, () => {
            console.log(`Server running on port ${config.port}`);
            console.log(`Server listening on http://localhost:${config.port}`);
        });

        // Configure keep-alive timeouts for persistent connections (e.g., MCP clients)
        server.keepAliveTimeout = 120_000; // 120 seconds
        server.headersTimeout = 125_000; // must be > keepAliveTimeout

        server.on('error', (err) => {
            console.error('Server error:', err);
        });

        // Close the database on docker stop / Ctrl-C. SQLite then folds its
        // -wal file back into the main file, so the next start-up backup
        // and any copy of the file hold every write.
        let shuttingDown = false;
        const shutdown = (signal) => {
            if (shuttingDown) return;
            shuttingDown = true;
            console.log(`${signal} received, shutting down`);
            let closing = false;
            const exit = () => {
                if (closing) return;
                closing = true;
                sequelize
                    .close()
                    .catch((error) =>
                        console.error('Error closing the database:', error)
                    )
                    .finally(() => process.exit(0));
            };
            // Open keep-alive connections (MCP clients) would hold
            // server.close for minutes; stop waiting well before Docker
            // kills the process.
            setTimeout(exit, 5000).unref();
            server.close(exit);
            server.closeIdleConnections();
        };
        process.once('SIGTERM', () => shutdown('SIGTERM'));
        process.once('SIGINT', () => shutdown('SIGINT'));
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
}

if (require.main === module) {
    startServer();
}

module.exports = app;
