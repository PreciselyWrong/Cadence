package ch.nicolab.cadence

import android.Manifest
import android.content.pm.PackageManager
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.annotation.StringRes
import androidx.compose.animation.Crossfade
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.Checklist
import androidx.compose.material.icons.filled.Hexagon
import androidx.compose.material.icons.filled.Insights
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.material.icons.outlined.Checklist
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.Hexagon
import androidx.compose.material.icons.outlined.Insights
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.core.content.ContextCompat
import androidx.health.connect.client.PermissionController
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import ch.nicolab.cadence.tasks.live.AgentInbox
import ch.nicolab.cadence.tasks.live.AgentMessages
import ch.nicolab.cadence.tasks.ui.AgentMessageBanner
import ch.nicolab.cadence.agenda.AgendaScreen
import ch.nicolab.cadence.bilan.BilanScreen
import ch.nicolab.cadence.bilan.HabitStatisticsSheet
import ch.nicolab.cadence.data.local.model.PersistedHabit
import ch.nicolab.cadence.designsystem.components.CadenceNavigation
import ch.nicolab.cadence.designsystem.components.CadenceScreen
import ch.nicolab.cadence.designsystem.components.CadenceSheet
import ch.nicolab.cadence.designsystem.components.CadenceSnackbarHost
import ch.nicolab.cadence.designsystem.components.LocalAppSnackbarHostState
import ch.nicolab.cadence.designsystem.components.NavDestination
import ch.nicolab.cadence.designsystem.components.LocalNavActionHost
import ch.nicolab.cadence.designsystem.components.NavAction
import ch.nicolab.cadence.tasks.ui.QuickAddSheet
import androidx.compose.material.icons.outlined.Add
import ch.nicolab.cadence.designsystem.components.NavActionHost
import ch.nicolab.cadence.designsystem.components.NavigationBarScrim
import ch.nicolab.cadence.designsystem.components.PrimaryAction
import ch.nicolab.cadence.designsystem.components.SecondaryAction
import ch.nicolab.cadence.designsystem.components.TertiaryAction
import ch.nicolab.cadence.designsystem.components.GlassPanels
import ch.nicolab.cadence.designsystem.components.LocalBackdrop
import ch.nicolab.cadence.designsystem.components.backdropSource
import ch.nicolab.cadence.designsystem.components.navigationClearance
import ch.nicolab.cadence.designsystem.components.rememberBackdrop
import ch.nicolab.cadence.designsystem.theme.Radius
import ch.nicolab.cadence.designsystem.theme.Space
import ch.nicolab.cadence.designsystem.theme.cadence
import ch.nicolab.cadence.domain.AbstinenceProfile
import ch.nicolab.cadence.domain.GoalDirection
import ch.nicolab.cadence.domain.GoalType
import ch.nicolab.cadence.habits.EntryEditor
import ch.nicolab.cadence.habits.GroupPickerSheet
import ch.nicolab.cadence.habits.HabitOptionsSheet
import ch.nicolab.cadence.habits.HabitsTab
import ch.nicolab.cadence.habits.LearnedQuestionSheet
import ch.nicolab.cadence.habits.LearnedQuestionsPanelHost
import ch.nicolab.cadence.habits.QuickSheet
import ch.nicolab.cadence.habits.RoutineStrip
import ch.nicolab.cadence.habits.habitTint
import ch.nicolab.cadence.health.HealthConnectGateway
import ch.nicolab.cadence.health.HealthConnectRulesSheet
import ch.nicolab.cadence.tasks.TasksGraph
import ch.nicolab.cadence.settings.SettingsDeps
import ch.nicolab.cadence.settings.CALENDARS_SETTINGS_PAGE
import ch.nicolab.cadence.settings.SettingsScreen
import ch.nicolab.cadence.tasks.search.SearchEntry
import ch.nicolab.cadence.tasks.search.SearchKind
import ch.nicolab.cadence.tasks.ui.GoalsScreen
import ch.nicolab.cadence.tasks.ui.triage.TriageRoute
import ch.nicolab.cadence.tasks.ui.LocalEntityIconPicker
import ch.nicolab.cadence.tasks.ui.LocalEntityIcons
import ch.nicolab.cadence.tasks.ui.SearchScreen
import ch.nicolab.cadence.tasks.ui.TasksScreen
import ch.nicolab.cadence.tasks.google.GoogleOAuthOutcome
import ch.nicolab.cadence.tasks.google.GoogleOAuthRoute
import ch.nicolab.cadence.tasks.live.NotificationRoute
import ch.nicolab.cadence.tasks.live.NotificationTarget
import ch.nicolab.cadence.tasks.live.pluginPageIntent
import ch.nicolab.cadence.tasks.planning.PlanTrayRequest
import ch.nicolab.cadence.tasks.proposals.ProposalRepository
import ch.nicolab.cadence.tasks.ui.notifications.NotificationsScreen
import ch.nicolab.cadence.tasks.proposals.ProposalTab
import ch.nicolab.cadence.tasks.ui.proposals.CareerScreen
import ch.nicolab.cadence.tasks.ui.proposals.MorningRitualScreen
import ch.nicolab.cadence.tasks.ui.proposals.WeekendSheet
import ch.nicolab.cadence.tasks.ui.proposals.ProposalSheet
import ch.nicolab.cadence.tasks.ui.review.ReviewScreen
import ch.nicolab.cadence.ui.icon.HabitIconPicker
import ch.nicolab.cadence.ui.icon.HabitIconRegistry
import java.time.LocalDate
import java.util.UUID
import kotlinx.coroutines.launch

internal enum class Tab(@param:StringRes val label: Int, val icon: ImageVector, val selectedIcon: ImageVector) {
    TASKS(R.string.tab_tasks, Icons.Outlined.Checklist, Icons.Filled.Checklist),
    AGENDA(R.string.tab_agenda, Icons.Outlined.CalendarMonth, Icons.Filled.CalendarMonth),
    HABITS(R.string.tab_habits, Icons.Outlined.Hexagon, Icons.Filled.Hexagon),
    BILAN(R.string.tab_bilan, Icons.Outlined.Insights, Icons.Filled.Insights),
}

/**
 * Onglet restauré par son nom. Un nom retiré (l'ancien onglet Inbox) ou inconnu retombe sur Tâches, sans planter.
 */
internal fun tabNamed(name: String?): Tab = Tab.entries.firstOrNull { it.name == name } ?: Tab.TASKS

private val tabSaver = androidx.compose.runtime.saveable.Saver<Tab, String>(
    save = { it.name },
    restore = { tabNamed(it) },
)

@Composable
@OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)
internal fun CadenceAppScreen(
    viewModel: MainViewModel,
    editHabitId: String? = null,
    openQuestionHabitId: String? = null,
    openQuestionForAmount: Boolean = false,
    openAgenda: Boolean = false,
    openTriage: Boolean = false,
) {
    val habits by viewModel.habits.collectAsStateWithLifecycle()
    val groups by viewModel.groups.collectAsStateWithLifecycle()
    val timers by viewModel.timers.collectAsStateWithLifecycle()
    val lastEntry by viewModel.lastEntry.collectAsStateWithLifecycle()
    val busy by viewModel.isSaving.collectAsStateWithLifecycle()
    val saveError by viewModel.saveError.collectAsStateWithLifecycle()
    val healthConnectState by viewModel.healthConnectState.collectAsStateWithLifecycle()
    // Clé propre : l'ancienne valeur sérialisée (enum) n'est jamais relue.
    var tab by rememberSaveable(key = "main-tab", stateSaver = tabSaver) { mutableStateOf(Tab.TASKS) }
    var settingsOpen by rememberSaveable { mutableStateOf(false) }
    // Rubrique sur laquelle les Réglages s'ouvrent ; null : la liste des rubriques.
    var settingsPage by rememberSaveable { mutableStateOf<String?>(null) }
    val openSettings: (String?) -> Unit = { page ->
        settingsPage = page
        settingsOpen = true
    }
    var searchOpen by rememberSaveable { mutableStateOf(false) }
    var reviewOpen by rememberSaveable { mutableStateOf(false) }
    var careerOpen by rememberSaveable { mutableStateOf(false) }
    // Week-end : uid de la semaine d'une notification, ou null pour la plus récente (Bilan).
    var weekendOpen by rememberSaveable { mutableStateOf(false) }
    var weekendUid by rememberSaveable { mutableStateOf<String?>(null) }
    var triageOpen by rememberSaveable { mutableStateOf(false) }
    // « Trier mes mails » directement (notification mail_ready) : la liste de « À trier » s'ouvre sur le paquet.
    var triageDeck by rememberSaveable { mutableStateOf(false) }
    // Paquet « Décider » directement (notification decisions_ready).
    var triageDecisions by rememberSaveable { mutableStateOf(false) }
    var notificationsOpen by rememberSaveable { mutableStateOf(false) }
    val agentMessages by AgentInbox.messages.collectAsStateWithLifecycle()
    var goalsOpen by rememberSaveable { mutableStateOf(false) }
    var projectToShow by rememberSaveable { mutableStateOf<String?>(null) }
    // Tâche à ouvrir (widget, rappel ou notification) ; effacée dès que Tâches l'a ouverte pour ne pas la rouvrir.
    var openingTaskUid by rememberSaveable { mutableStateOf<String?>(null) }
    BackHandler(enabled = settingsOpen) { settingsOpen = false }
    // Une notification d'événement ouvre l'Agenda, quel que soit l'onglet restauré.
    androidx.compose.runtime.LaunchedEffect(openAgenda) {
        if (openAgenda) {
            tab = Tab.AGENDA
            settingsOpen = false
        }
    }
    // Une notification du classement ouvre « À trier », quel que soit l'onglet restauré.
    androidx.compose.runtime.LaunchedEffect(openTriage) {
        if (openTriage) {
            triageOpen = true
            settingsOpen = false
        }
    }
    // Propositions d'agent : une notification ouvre la feuille de la semaine (sur tout onglet), Planifier ou la revue.
    val proposalContext = androidx.compose.ui.platform.LocalContext.current
    val proposals = androidx.compose.runtime.remember(proposalContext) { ProposalRepository.of(proposalContext) }
    val proposalSheet by proposals.sheet.collectAsStateWithLifecycle()
    val proposalRitual by proposals.ritual.collectAsStateWithLifecycle()
    val morningMails by proposals.morningMails.collectAsStateWithLifecycle()
    val proposalTab by proposals.tab.collectAsStateWithLifecycle()
    androidx.compose.runtime.LaunchedEffect(proposalTab) {
        when (proposalTab) {
            ProposalTab.PLAN -> {
                tab = Tab.TASKS
                settingsOpen = false
            }
            ProposalTab.REVIEW -> {
                tab = Tab.BILAN
                settingsOpen = false
                reviewOpen = true
                proposals.consumeTab()
            }
            ProposalTab.CAREER -> {
                tab = Tab.BILAN
                settingsOpen = false
                careerOpen = true
                proposals.consumeTab()
            }
            null -> Unit
        }
    }
    val backdrop = rememberBackdrop()
    var editorId by rememberSaveable { mutableStateOf<String?>(null) }
    val editor = habits.firstOrNull { it.stored.id == editorId }
    var creating by rememberSaveable { mutableStateOf(false) }
    var choosingCreation by rememberSaveable { mutableStateOf(false) }
    var creatingAbstinence by rememberSaveable { mutableStateOf(false) }
    var creatingTracker by rememberSaveable { mutableStateOf(false) }
    var editIntentHandled by rememberSaveable { mutableStateOf(false) }
    val pendingQuestions by viewModel.pendingQuestions.collectAsStateWithLifecycle()
    var answeringHabitId by rememberSaveable { mutableStateOf<String?>(null) }
    var learningHabitId by rememberSaveable { mutableStateOf<String?>(null) }
    var questionIntentHandled by rememberSaveable { mutableStateOf(false) }
    androidx.compose.runtime.LaunchedEffect(openQuestionHabitId, pendingQuestions) {
        if (!questionIntentHandled && openQuestionHabitId != null && pendingQuestions.any { it.habitId == openQuestionHabitId }) {
            answeringHabitId = openQuestionHabitId
            questionIntentHandled = true
        }
    }
    androidx.compose.runtime.LaunchedEffect(editHabitId, habits) {
        if (!editIntentHandled && editHabitId != null) habits.firstOrNull { it.stored.id == editHabitId }?.let {
            editorId = it.stored.id
            editIntentHandled = true
        }
    }
    var quickHabitId by rememberSaveable { mutableStateOf<String?>(null) }
    var statisticsHabitId by rememberSaveable { mutableStateOf<String?>(null) }
    val quick = habits.firstOrNull { it.stored.id == quickHabitId }
    var correctingId by rememberSaveable { mutableStateOf<String?>(null) }
    val correcting = habits.asSequence().flatMap { it.recentEntries.asSequence() }.firstOrNull { it.id == correctingId }
    var options by remember { mutableStateOf<HabitCardState?>(null) }
    var skipping by remember { mutableStateOf<HabitCardState?>(null) }
    var travelling by remember { mutableStateOf(false) }
    var groupFilter by rememberSaveable { mutableStateOf<String?>(null) }
    // Un groupe supprimé pendant qu'il filtrait la vue ne doit pas la laisser vide.
    if (groupFilter != null && groups.isNotEmpty() && groups.none { it.id == groupFilter }) groupFilter = null
    var movingToGroup by remember { mutableStateOf<HabitCardState?>(null) }
    var deleting by remember { mutableStateOf<PersistedHabit?>(null) }
    var backupMessage by remember { mutableStateOf<String?>(null) }
    var healthConnectRulesOpen by rememberSaveable { mutableStateOf(false) }
    val context = LocalContext.current
    val offerReturn by viewModel.offerReturn.collectAsStateWithLifecycle()
    val snackbar = remember { androidx.compose.material3.SnackbarHostState() }
    val scope = androidx.compose.runtime.rememberCoroutineScope()
    androidx.compose.runtime.LaunchedEffect(saveError) {
        saveError?.let { snackbar.showSnackbar(it) }
    }
    val exportedMessage = stringResource(R.string.backup_exported)
    val importedMessage = stringResource(R.string.backup_imported)
    val notificationPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { }
    val healthConnectPermission = rememberLauncherForActivityResult(
        PermissionController.createRequestPermissionResultContract(),
        viewModel::onHealthConnectPermissionResult,
    )
    val exportLauncher = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        uri?.let { destination -> viewModel.exportBackup { content -> context.contentResolver.openOutputStream(destination)?.bufferedWriter()?.use { it.write(content) }; backupMessage = exportedMessage } }
    }
    val importLauncher = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        uri?.let { source ->
            val content = context.contentResolver.openInputStream(source)?.bufferedReader()?.use { it.readText() } ?: return@let
            viewModel.importBackup(content, { backupMessage = importedMessage }, { backupMessage = it })
        }
    }
    // Cible d'un toucher (écran des notifications ou notification système) : la même pour les deux.
    val openTarget: (NotificationTarget) -> Unit = { target ->
        settingsOpen = false
        notificationsOpen = false
        when (target) {
            is NotificationTarget.ProposalSheet -> proposals.show(target.uid)
            is NotificationTarget.MorningRitual -> proposals.startMorning(target.uid)
            NotificationTarget.Review -> {
                tab = Tab.BILAN
                reviewOpen = true
            }
            NotificationTarget.Career -> {
                tab = Tab.BILAN
                careerOpen = true
            }
            is NotificationTarget.Weekend -> {
                weekendUid = target.uid
                weekendOpen = true
            }
            NotificationTarget.MailDeck -> {
                triageDeck = true
                triageOpen = true
            }
            NotificationTarget.DecisionsDeck -> {
                triageDecisions = true
                triageOpen = true
            }
            NotificationTarget.CalendarSettings -> openSettings(CALENDARS_SETTINGS_PAGE)
            is NotificationTarget.Plugin -> scope.launch { pluginPageIntent(context, target.page)?.let(context::startActivity) }
            is NotificationTarget.Task -> {
                tab = Tab.TASKS
                openingTaskUid = target.uid
            }
            is NotificationTarget.Project -> {
                tab = Tab.TASKS
                projectToShow = target.uid
            }
            NotificationTarget.Center -> notificationsOpen = true
        }
    }
    val routedTarget by NotificationRoute.pending.collectAsStateWithLifecycle()
    androidx.compose.runtime.LaunchedEffect(routedTarget) {
        routedTarget?.let { target ->
            NotificationRoute.consume()
            openTarget(target)
        }
    }
    val googleOutcome by GoogleOAuthRoute.pending.collectAsStateWithLifecycle()
    androidx.compose.runtime.LaunchedEffect(googleOutcome) {
        val outcome = googleOutcome ?: return@LaunchedEffect
        GoogleOAuthRoute.consume()
        val text = when (outcome) {
            GoogleOAuthOutcome.Connected -> context.getString(R.string.google_oauth_connected)
            GoogleOAuthOutcome.Denied -> context.getString(R.string.google_oauth_denied)
            is GoogleOAuthOutcome.Error -> outcome.message?.let {
                context.getString(R.string.google_oauth_error_message, it)
            } ?: context.getString(R.string.google_oauth_error)
        }
        snackbar.currentSnackbarData?.dismiss()
        snackbar.showSnackbar(text)
    }
    val destinations = Tab.entries.map { NavDestination(stringResource(it.label), it.icon, it.selectedIcon) }
    val settingsDeps = SettingsDeps(
        groups = groups,
        habitCountByGroup = habits.groupingBy { it.stored.groupId }.eachCount(),
        saveGroup = viewModel::saveGroup,
        addGroup = { viewModel.addGroup(it, 8 * 60, 12 * 60) },
        deleteGroup = viewModel::deleteGroup,
        moveGroup = viewModel::moveGroup,
        startTravel = { travelling = true },
        export = { exportLauncher.launch("cadence-backup.json") },
        import = { importLauncher.launch(arrayOf("application/json")) },
        message = backupMessage,
        healthConnectState = healthConnectState,
        hasDurationHabits = habits.any { it.stored.active && !it.stored.archived && it.stored.goal.goalType == GoalType.DURATION },
        connectHealth = { healthConnectPermission.launch(HealthConnectGateway.permissions) },
        syncHealth = viewModel::syncHealthConnect,
        setHealthSyncEnabled = viewModel::setHealthConnectSyncEnabled,
        manageHealthAccess = { runCatching { context.startActivity(viewModel.healthConnectManageIntent()) } },
        configureHealth = { healthConnectRulesOpen = true },
    )

    // Le + vit au centre de la barre du bas, sur tous les onglets : celui de l'onglet ouvert s'il en déclare un
    // (Tâches, Agenda, Habitudes), sinon l'ajout d'une tâche.
    val navActionHost = remember { NavActionHost() }
    var addTaskOpen by remember { mutableStateOf(false) }
    val defaultAdd = NavAction(Icons.Outlined.Add, stringResource(ch.nicolab.cadence.tasks.R.string.tasks_fab_add)) { addTaskOpen = true }
    CadenceScreen {
        CompositionLocalProvider(
            LocalAppSnackbarHostState provides snackbar,
            LocalNavActionHost provides navActionHost,
            LocalBackdrop provides backdrop,
            LocalEntityIcons provides { id -> HabitIconRegistry.getIcon(id).imageVector },
            LocalEntityIconPicker provides { selected, onPick -> HabitIconPicker(selected, onPick) },
        ) {
            // Message d'agent non lu : une ligne au-dessus de l'écran, qui prend alors la marge de la barre d'état.
            val agentBanner = if (settingsOpen) null else AgentMessages.banner(agentMessages)
            Column(Modifier.fillMaxSize().backdropSource(backdrop)) {
                agentBanner?.let { AgentMessageBanner(it, Modifier.statusBarsPadding()) }
                Crossfade(
                    targetState = if (settingsOpen) null else tab,
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f)
                        .then(if (agentBanner != null) Modifier.consumeWindowInsets(WindowInsets.statusBars) else Modifier),
                    label = "screen",
                ) { current ->
                    when (current) {
                        null -> SettingsScreen(settingsDeps, onBack = { settingsOpen = false }, initialPage = settingsPage)
                        Tab.TASKS -> TasksScreen(
                            openTaskUid = openingTaskUid,
                            onTaskOpened = { openingTaskUid = null },
                            showPlan = proposalTab == ProposalTab.PLAN,
                            onPlanShown = proposals::consumeTab,
                            showProjectUid = projectToShow,
                            onProjectShown = { projectToShow = null },
                            onOpenSearch = { searchOpen = true },
                            onOpenSettings = { openSettings(null) },
                            onOpenNotifications = { notificationsOpen = true },
                            routineStrip = {
                                RoutineStrip(
                                    habits = habits,
                                    groups = groups,
                                    quick = { viewModel.clearSaveError(); quickHabitId = it.stored.id },
                                    openHabits = { tab = Tab.HABITS },
                                )
                            },
                        )
                        Tab.AGENDA -> AgendaScreen(
                            onOpenHabit = { viewModel.clearSaveError(); quickHabitId = it },
                            onOpenSettings = { openSettings(null) },
                            onOpenNotifications = { notificationsOpen = true },
                            onOpenCalendarSettings = { openSettings(CALENDARS_SETTINGS_PAGE) },
                        )
                        Tab.HABITS -> HabitsTab(
                            habits = habits,
                            groups = groups,
                            selectedGroupId = groupFilter,
                            onSelectGroup = { groupFilter = it },
                            quick = { viewModel.clearSaveError(); quickHabitId = it.stored.id },
                            options = { options = it },
                            create = { choosingCreation = true },
                            openSettings = { openSettings(null) },
                            openNotifications = { notificationsOpen = true },
                            timers = timers,
                            busy = busy,
                            direct = { item -> viewModel.directAction(item) { receipt ->
                                snackbar.currentSnackbarData?.dismiss()
                                scope.launch {
                                    val result = snackbar.showSnackbar(
                                        context.getString(if (receipt.entryId != null) R.string.today_saved else R.string.today_timer_started, item.stored.name),
                                        actionLabel = context.getString(R.string.today_undo),
                                        duration = androidx.compose.material3.SnackbarDuration.Short,
                                    )
                                    if (result == androidx.compose.material3.SnackbarResult.ActionPerformed) viewModel.undoDirectAction(receipt)
                                }
                            } },
                            offerReturn = offerReturn,
                            resume = viewModel::dismissReturn,
                            edit = { viewModel.clearSaveError(); editorId = it.stored.id },
                            questions = pendingQuestions,
                            answer = { answeringHabitId = it.habitId },
                        )
                        Tab.BILAN -> BilanScreen(
                            habits = habits,
                            quick = { viewModel.clearSaveError(); quickHabitId = it.stored.id },
                            options = { options = it },
                            onCorrect = { viewModel.clearSaveError(); correctingId = it.id },
                            onOpenReview = { reviewOpen = true },
                            onOpenCareer = { careerOpen = true },
                            onOpenWeekend = { weekendUid = null; weekendOpen = true },
                            onOpenGoals = { goalsOpen = true },
                            onOpenSettings = { openSettings(null) },
                            onOpenNotifications = { notificationsOpen = true },
                        )
                    }
                }
            }
            if (searchOpen) SearchScreen(
                habits = habits.filter { !it.stored.archived }.map {
                    SearchEntry(SearchKind.HABIT, it.stored.id, it.stored.name)
                },
                onBack = { searchOpen = false },
                onOpenProject = { uid ->
                    searchOpen = false
                    tab = Tab.TASKS
                    projectToShow = uid
                },
                onOpenHabit = { id ->
                    searchOpen = false
                    viewModel.clearSaveError()
                    quickHabitId = id
                },
            )
            if (reviewOpen) ReviewScreen(
                onBack = { reviewOpen = false },
                onOpenProject = { uid ->
                    reviewOpen = false
                    tab = Tab.TASKS
                    projectToShow = uid
                },
            )
            if (careerOpen) CareerScreen(onBack = { careerOpen = false })
            if (goalsOpen) GoalsScreen(onBack = { goalsOpen = false })
            if (triageOpen) TriageRoute(onBack = {
                triageOpen = false
                triageDeck = false
                triageDecisions = false
            }, openDeck = triageDeck, openDecisions = triageDecisions)
            if (morningMails) {
                // « Ma matinée », étape Mails : le paquet seul, puis le rituel, ou Aujourd'hui s'il n'y en a pas.
                val next = {
                    if (proposals.mailsDone() == null) tab = Tab.TASKS
                }
                TriageRoute(onBack = next, openDeck = true, onDeckDone = next)
            }
            if (notificationsOpen) NotificationsScreen(onBack = { notificationsOpen = false }, onOpen = openTarget)
            proposalSheet?.let { uid -> ProposalSheet(uid, onClose = proposals::closeSheet) }
            proposalRitual?.let { uid ->
                MorningRitualScreen(
                    uid = uid,
                    onClose = proposals::closeRitual,
                    onApplied = {
                        proposals.closeRitual()
                        tab = Tab.TASKS
                    },
                )
            }
            if (weekendOpen) WeekendSheet(weekendUid, onClose = { weekendOpen = false })
            if (addTaskOpen) QuickAddSheet(
                onDismiss = { addTaskOpen = false },
                onShowToPlace = {
                    PlanTrayRequest.request()
                    tab = Tab.TASKS
                },
            )
            NavigationBarScrim()
            val fullOverlay = settingsOpen || searchOpen || reviewOpen || careerOpen || goalsOpen || triageOpen || notificationsOpen || proposalRitual != null || morningMails
            if (!fullOverlay) CadenceNavigation(destinations, tab.ordinal, Modifier.align(Alignment.BottomCenter), backdrop = backdrop, action = navActionHost.action ?: defaultAdd) { index ->
                tab = Tab.entries[index]
                openingTaskUid = null
            }
            CadenceSnackbarHost(
                snackbar,
                Modifier.align(Alignment.BottomCenter).padding(
                    // Sans barre flottante, la bannière s'arrête quand même au-dessus des boutons du système (3 boutons ou gestes).
                    bottom = if (fullOverlay) {
                        WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding() + Space.lg
                    } else {
                        navigationClearance() + Space.sm
                    },
                ),
                backdrop = backdrop,
            )
            GlassPanels(backdrop)
        }
    }

    quick?.let { item ->
        val openStatistics = { quickHabitId = null; statisticsHabitId = item.stored.id }
        if (item.stored.abstinenceProfile == AbstinenceProfile.ALCOHOL) AlcoholDetailSheet(
            item = item,
            dismiss = { if (!busy) quickHabitId = null },
            recordToday = { saved -> viewModel.recordAlcoholToday(item, saved) },
            saveConsumption = { existing, date, drinks, saved -> viewModel.saveAlcoholConsumption(item, existing, date, drinks, saved) },
            deleteConsumption = viewModel::deleteAlcoholConsumption,
            editHabit = { quickHabitId = null; viewModel.clearSaveError(); editorId = item.stored.id },
            openStatistics = openStatistics,
            busy = busy,
            error = saveError,
        ) else if (item.stored.goal.isAbstinence) AbstinenceDetailSheet(
            item = item,
            dismiss = { if (!busy) quickHabitId = null },
            onRecordOccurrence = { saved -> viewModel.recordAbstinenceOccurrence(item, null, saved) },
            onEdit = { quickHabitId = null; viewModel.clearSaveError(); editorId = item.stored.id },
            openStatistics = openStatistics,
            busy = busy,
            error = saveError,
        ) else QuickSheet(
            item,
            { value, note -> viewModel.addEntry(item, value, "APP", UUID.randomUUID().toString(), note) },
            lastEntry?.undoableFor(item.stored.id)?.let { { viewModel.undoLastEntry(item.stored.id) } },
            { viewModel.clearSaveError(); correctingId = it.id },
            timers[item.stored.id],
            { viewModel.startTimer(item.stored.id) },
            { viewModel.pauseTimer(item.stored.id) },
            { viewModel.finishTimer(item) },
            { viewModel.resetTimer(item.stored.id) },
            { quickHabitId = null },
            openStatistics,
        )
    }
    habits.firstOrNull { it.stored.id == statisticsHabitId }?.let { item ->
        HabitStatisticsSheet(
            item,
            dismiss = { statisticsHabitId = null },
            onCorrect = { viewModel.clearSaveError(); correctingId = it.id },
        ) {
            statisticsHabitId = null
            quickHabitId = item.stored.id
        }
    }
    correcting?.let { entry ->
        val habit = habits.firstOrNull { it.stored.id == entry.habitId }
        EntryEditor(
            entry = entry,
            goalType = habit?.stored?.goal?.goalType ?: GoalType.QUANTITY,
            unit = habit?.stored?.goal?.unit,
            accent = habit?.let { habitTint(it) } ?: cadence.primary,
            dismiss = { if (!busy) correctingId = null },
            save = { value, date, time, note ->
                viewModel.correctEntry(entry, value, date, time, note) { correctingId = null }
            },
            delete = { viewModel.deleteEntry(entry.id) { correctingId = null } },
            busy = busy,
            saveError = saveError,
            occurrenceOnly = habit?.stored?.goal?.isAbstinence == true,
        )
    }
    pendingQuestions.firstOrNull { it.habitId == answeringHabitId }?.let { question ->
        val habit = habits.firstOrNull { it.stored.id == question.habitId }
        LearnedQuestionSheet(
            question = question,
            habitName = habit?.stored?.name.orEmpty(),
            tint = habit?.let { habitTint(it) } ?: cadence.primary,
            busy = busy,
            error = saveError,
            dismiss = { if (!busy) answeringHabitId = null },
            startWithAmount = openQuestionForAmount && question.habitId == openQuestionHabitId,
            answer = { viewModel.answerQuestion(question, it) { answeringHabitId = null } },
            ignore = { viewModel.dismissQuestion(question); answeringHabitId = null },
            muteWeekday = { viewModel.muteLearnedWeekday(question.habitId, question.weekday) { answeringHabitId = null } },
        )
    }
    learningHabitId?.let { id ->
        habits.firstOrNull { it.stored.id == id }?.let { item ->
            LearnedQuestionsPanelHost(item, viewModel) { learningHabitId = null }
        }
    }
    options?.let { item ->
        HabitOptionsSheet(
            item,
            dismiss = { options = null },
            edit = { viewModel.clearSaveError(); editorId = item.stored.id; options = null },
            pause = { viewModel.togglePause(item); options = null },
            skipToday = { skipping = item; options = null },
            cancelSkip = { viewModel.cancelSkip(it); options = null },
            resumePause = { viewModel.resumePause(it); options = null },
            moveToGroup = { movingToGroup = item; options = null },
            stopProgression = { viewModel.stopProgression(item.stored); options = null },
            archive = { viewModel.archiveHabit(item.stored, !item.stored.archived); options = null },
            duplicate = { viewModel.duplicateHabit(item.stored); options = null },
            up = { viewModel.moveHabit(item.stored.id, -1); options = null },
            down = { viewModel.moveHabit(item.stored.id, 1); options = null },
            delete = { deleting = item.stored; options = null },
            learnedQuestions = { learningHabitId = item.stored.id; options = null }.takeIf { item.stored.goal.isTracker || item.stored.goal.isAbstinence },
        )
    }
    movingToGroup?.let { item ->
        GroupPickerSheet(item, groups, { movingToGroup = null }) { groupId ->
            viewModel.moveHabitToGroup(item.stored, groupId)
            movingToGroup = null
        }
    }
    skipping?.let { item ->
        SkipSheet(habitTint(item), { skipping = null }) { reason, label ->
            viewModel.skipToday(item, reason, label)
            skipping = null
        }
    }
    if (travelling) {
        TravelSheet(habits, groups, LocalDate.now(), { travelling = false }) { ids, from, to ->
            viewModel.startTravel(ids, from, to)
            travelling = false
        }
    }
    if (choosingCreation) CadenceSheet(
        title = stringResource(R.string.create_choose_title),
        subtitle = stringResource(R.string.create_choose_subtitle),
        dismiss = { choosingCreation = false },
    ) {
        PrimaryAction(stringResource(R.string.create_regular_habit), Modifier.fillMaxWidth()) {
            viewModel.clearSaveError(); choosingCreation = false; creating = true
        }
        Spacer(Modifier.height(Space.md))
        SecondaryAction(stringResource(R.string.create_activity), Modifier.fillMaxWidth()) {
            viewModel.clearSaveError(); choosingCreation = false; creatingTracker = true
        }
        Spacer(Modifier.height(Space.md))
        SecondaryAction(stringResource(R.string.create_abstinence), Modifier.fillMaxWidth()) {
            viewModel.clearSaveError(); choosingCreation = false; creatingAbstinence = true
        }
    }
    if (creating || creatingTracker || creatingAbstinence || editor != null) {
        val dismissEditor = { if (!busy) { creating = false; creatingTracker = false; creatingAbstinence = false; editorId = null } }
        val save: (PersistedHabit, List<Long>, List<String>, Boolean, Boolean) -> Unit = { habit, quickValues, reminderTimes, conditional, isNew ->
            if (!busy) {
                val needsNotifications = reminderTimes.isNotEmpty() ||
                    (habit.goal.isAbstinence && AbstinenceGuide.milestones(habit.abstinenceProfile).isNotEmpty())
                if (needsNotifications && android.os.Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
                viewModel.saveHabit(habit, quickValues, reminderTimes, conditional, isNew) {
                    creating = false; creatingTracker = false; creatingAbstinence = false; editorId = null
                }
            }
        }
        if (creatingAbstinence || editor?.stored?.goal?.isAbstinence == true) {
            AbstinenceSetupSheet(editor, groups, dismissEditor, save, busy, saveError)
        } else HabitEditor(editor, groups, dismissEditor, busy, saveError,
            initialDirection = if (creatingTracker) GoalDirection.TRACK_ONLY else GoalDirection.AT_LEAST, save = save)
    }
    if (healthConnectRulesOpen) {
        val context = LocalContext.current
        val healthConnectTags by remember { TasksGraph.repository(context).observeTags() }.collectAsStateWithLifecycle(initialValue = emptyList())
        HealthConnectRulesSheet(
            habits = habits.filter { it.stored.active && !it.stored.archived && it.stored.goal.goalType in HEALTH_CONNECT_GOAL_TYPES },
            rules = healthConnectState.rules,
            tags = healthConnectTags,
            taskRules = healthConnectState.taskRules,
            sources = healthConnectState.sources,
            dismiss = { healthConnectRulesOpen = false },
            save = { viewModel.saveHealthConnectRule(it) },
            delete = { viewModel.deleteHealthConnectRule(it) },
            saveTaskRule = { viewModel.saveHealthConnectTaskRule(it) },
            deleteTaskRule = { viewModel.deleteHealthConnectTaskRule(it) },
        )
    }
    deleting?.let { habit -> DeleteDialog({ deleting = null }) { viewModel.deleteHabit(habit.id); deleting = null } }
}

@Composable
private fun DeleteDialog(dismiss: () -> Unit, confirm: () -> Unit) {
    val palette = cadence
    AlertDialog(
        onDismissRequest = dismiss,
        shape = Radius.Panel,
        containerColor = palette.card,
        titleContentColor = palette.onSurface,
        textContentColor = palette.onSurfaceVariant,
        icon = { Icon(Icons.Outlined.Delete, null, tint = palette.error) },
        title = { Text(stringResource(R.string.delete_dialog_title), style = MaterialTheme.typography.headlineSmall) },
        text = { Text(stringResource(R.string.delete_dialog_message), style = MaterialTheme.typography.bodySmall) },
        confirmButton = { PrimaryAction(stringResource(R.string.delete_dialog_confirm), accent = palette.error, onClick = confirm) },
        dismissButton = { TertiaryAction(stringResource(R.string.delete_dialog_cancel), onClick = dismiss) },
    )
}

