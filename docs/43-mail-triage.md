# Mail cards in "À trier"

Status: contract v2 (choices, draft, archive, note, action report) built on the server on 2026-11-13, then in the web and Android decks the same day; see « Contract v2 » and « Trier mes mails » deck. Server built on 2026-11-12 (`backend/modules/triage/mail.js`, MCP tools, route, Gmail gateway); web card built the same day (`frontend/components/Triage/MailCard.tsx`); Android card the same day (1.17.0, `android/tasks/.../ui/triage/MailCards.kt`). « Trier mes mails » deck and the appointment decision (`event`) on 2026-11-13, server, web and Android; the Hermes side was built the same day (see Hermes contract), not yet deployed. Tracked in `TODO.md` › Next.

Mail that asks something of the user shows up as cards in the triage queue (`docs/40-triage.md`), next to the other proposals. The user decides there in one gesture. Cadence is not a mail client: it never shows a full message, never sends, and only touches Gmail to archive a thread when the user asks for it.

## Why this shape

- The mail-sorting agent already reads Gmail and prepares reply drafts through the restricted Gmail tool (`integrations/hermes-gmail/`). What is missing is a place to decide, and chat is a poor one.
- A real client (IMAP, threads, HTML rendering, sending, attachments) would take months, stay worse than Gmail, and put untrusted HTML and mail tokens inside Cadence.
- Cadence already has the queue, its gestures on web and Android, offline reading and the MCP write path. Mail cards reuse all of it.

## Rules

- **The agent proposes, the user decides.** A card changes nothing until the user taps it, like every triage card.
- **What gets a card is the agent's choice.** At first only threads asking for a reply, a task or a decision; since contract v2 the agent may go through the whole inbox, newsletters included (see « Unsubscribe »).
- **One card per thread.** Keyed on `(user, account, thread_id)`. A new message on a thread already pending updates its card; a thread already decided gets a new card only if a new message arrives after the decision.
- **Summary first, full mail on demand.** A card holds the sender, subject and date, then the agent's useful summary (up to 500 characters, usually 2 to 3 lines): who wrote, what it concerns, what to do and by when. Line breaks are preserved. `excerpt` holds the complete mail as plain text, up to 20,000 characters; longer input is refused. It is folded by default under « Lire le mail »; the button unfolds the whole text and becomes « Réduire ». Prepared draft fields remain separate (`draft_excerpt` and v2 `draft`).
- **Untrusted text.** Sender, subject, summary, full mail and draft excerpt are shown as plain text: no Markdown, no links. Control characters and the characters that reorder or hide text (bidi controls, zero-width) are dropped when stored. The only links are `gmail_url`, accepted only when it starts with `https://mail.google.com/`, and the sender's unsubscribe page (see « Unsubscribe »).
- **Gmail writes stay narrow.** Cadence makes no Gmail write itself on a card decision. The legacy `archive` flag archives a thread through the restricted Gmail tool's `archive_thread`, only if that tool is configured (see Gmail gateway). The v2 draft and archive decisions only record a request: Hermes carries it out through its own Gmail gateway and reports back (`report_mail_action`). Sending always happens in Gmail, by the user.
- **Short retention.** A decided card is deleted 30 days after its decision (daily compaction).

## Card

Triage item `type: mail`, `source: mail`, `action: decide_mail`, `payload`:

| Field | |
|---|---|
| `mail_uid` | Cadence id of the card |
| `account` | Account key of the Gmail tool (no address) |
| `from_name`, `from_address` | Sender |
| `subject` | Subject line |
| `received_at` | Last message of the thread, ISO 8601 |
| `summary` | Who writes, what it concerns, what to do and by when; up to 500 characters, usually 2 to 3 lines with line breaks preserved |
| `suggestion` | `{ kind: task \| reply \| read \| event, task_name?, due_date?, horizon?, project_uid?, event? }`; `horizon` (`week`, `next_week`, `this_month`, `next_month`, `someday`) parks the task on a Plan horizon when the mail gives no day (a day wins); `event` (kind `event` only): `{ title, start, end, all_day, location? }`, `start` a day `YYYY-MM-DD` (all day) or an ISO 8601 time with its offset, `end` of the same kind and after `start` |
| `draft_excerpt` | First 280 characters of the prepared draft, if any |
| `gmail_url` | Opens the thread (or the draft) in Gmail |

`reason` (shown on the card) is the summary.

## Decisions

`POST /triage/mail/:uid/decide` with `{ decision, payload?, archive?, idempotency_key? }`:

| Decision | Effect |
|---|---|
| `task` | Creates a task through the MCP tools: name and date or `horizon` from `payload` (prefilled from `suggestion`; `horizon` becomes `week_of` / `month_of` / `#someday` through `update_task`, ignored when a day is given), note with the summary and `gmail_url`, source `gmail` with the Gmail address as `source_url` (the source badge). Card done. |
| `reply` | The client opens `gmail_url` (the draft when there is one). Card done: sent at once on the web card, after the undo window in the deck. |
| `event` | An appointment for the agent to put in the user's Google Calendar: `payload` may correct `title`, `start`, `end`, `location` (a new `start` without `end` drops the old end), the rest comes from `suggestion.event`; title defaults to the subject. Refused (400, card kept) without any start. Stored on the card as `event: { title, start, end, all_day, location?, state: requested }`. Cadence never writes to the calendar itself: the agent does (see Hermes contract). Card done. |
| `later` | Card hidden until `payload.until` (default tomorrow 08:00, profile time zone). |
| `dismiss` | Card done. |

`archive: true` (offered on `task`, `reply`, `event` and `dismiss`, off by default) archives the thread in Gmail after the decision is stored. If the archive fails, the decision stays and the client shows « Pas archivé dans Gmail ». The same `idempotency_key` does nothing twice, as for `/triage/apply`.

## Agent side (MCP)

| Tool | |
|---|---|
| `propose_mail` | `account`, `thread_id`, `from_name`, `from_address`, `subject`, `received_at`, `summary`, `suggestion`, `draft_excerpt?`, `gmail_url`, and in v2 `options?`, `recommended?`, `draft?`, `excerpt?` (see « Contract v2 »). Creates or updates the card of the thread (rules above). Refuses a summary over 500 characters, a `gmail_url` outside Gmail, or an impossible date (`2026-02-31`). |
| `resolve_mail` | `account`, `thread_id`. Closes a waiting card (pending or put off) when the agent sees the thread handled in Gmail (answered, archived by hand). |
| `list_mail_cards` | Pending and recently decided cards, with their `decision` and `event`, so the agent does not propose a thread twice, learns from dismissals and finds the appointments still `requested`. |
| `report_mail_event` | `account`, `thread_id`, `state: created \| failed`, `url?` (only `https://calendar.google.com/…` or `https://www.google.com/calendar/…`), `error?` (200 characters). Records what came of an accepted appointment on its card. Refused on a card not decided as `event`. |
| `report_mail_action` | `account`, `thread_id`, `type: draft \| archive \| trash \| unsubscribe`, `ok`, `draft_url?`, `error?` (a code). Records what came of a requested draft or archive (v2, see « Contract v2 »). |

Every decision (not a replay of the same order) is also sent as the webhook and plugin event `mail.decided` (`docs/27-webhooks.md`), `data.mail`: `mail_uid`, `account`, `thread_id`, `subject`, `decision`, `task_uid`, `event`, `later_until`.

## Hermes contract

Built on 2026-11-13 in the Hermes repository and the Hermes plugin 2.5.0; still to deploy.

- **Propose.** The mail agent's 6:30 summary job proposes each mail to decide through `propose_mail` (through capgw, which only lets the card fields and a Gmail link through), with `suggestion: { kind: "event", event: { title, start, end?, location? } }` when a mail sets a meeting. When a thread is settled in the agent's own chat, it calls `resolve_mail`.
- **Create the accepted appointments, without AI.** Every 10 minutes a script-only job calls capgw's `mail_events_sync`: capgw reads the cards through `list_mail_cards`, and for each card decided `event` whose `event.state` is `requested`, creates the event in the primary Google Calendar from Cadence's data (never from an agent's arguments), once (private property `cadenceMail = <account>:<thread_id>`), then calls `report_mail_event` (`created` with the link, or `failed` for an unreadable date). Google unreachable or not yet authorized: the card stays `requested` for the next run. Agents never get `report_mail_event`. Needs the Google scope `calendar.events` on capgw's token.
- **`mail.decided`** stays available to webhooks and plugins; the Hermes plugin does not need it.
- **Chat on a card.** « Discuter » opens the plugin page with `?view=chat&mail=<mail_uid>`. The page reads the card from `GET /api/triage` (item `mail:<mail_uid>`), opens a new conversation with the profile of its setting `mailAgent`, and passes the card as data only.

## Storage and offline

- Table `mail_items`: `uid`, `user_id`, `account`, `thread_id`, the card fields, `status` (`pending`, `later`, `done`), `later_until`, `decision` (`task`, `reply`, `event`, `later`, `dismiss`, or `resolved` by the agent), `decided_at`, `decide_key`, `task_uid`, `archived_at`, `event` (JSON, the accepted appointment and its `state`, migration `20261113120000`), timestamps. Unique `(user_id, account, thread_id)`. Migration through the `safe*` helpers, checked on SQLite and PostgreSQL. `summary` allows 500 characters after the additive 2026-11-20 migration.
- Not a sync entity: like every triage card, the card comes with `GET /triage` (kept for offline reading on Android) and the decision is a REST call with an `idempotency_key`, replayed by the deferred calls. A decision made on both clients keeps the first one: the card is taken (status `deciding`) before the work, so two orders never both run; another decision answers 409 « Déjà traité ailleurs. », the same one is answered as done (`replayed: true`). A failed decision gives the card back and frees its key; a card left `deciding` by a crash is free again after 5 minutes. The last key stays on the card, even when a new message reopens it, so an old order resent later does not settle the new message.
- Cards are listed newest first, with no cap: the agent only proposes what asks for an action.
- `GET /triage` carries `mail_archive: true` when the Gmail gateway is set, so the clients show the archive option.

## Clients

- **Web** (`frontend/components/Triage/MailCard.tsx`): subject as title, sender and date, summary, draft excerpt, all as plain text; buttons **Tâche** (a form with the suggested name and due date, so 2 taps), **Répondre** (a link that opens `gmail_url` in a new tab, only when it is a Gmail address, and settles the card), **Plus tard**, **Ignorer**; the main button is Répondre when the agent suggests a reply, Tâche otherwise. « Archiver dans Gmail » (a check box, off) only when `mail_archive` is true; it is never sent with Plus tard, and « Pas archivé dans Gmail » shows when the archive failed. « À trier (n) » counts the cards.
- **Android** (1.17.0, `triage/MailCard.kt`, `ui/triage/MailCards.kt`): the same card and gestures; Tâche opens a sheet with the name and due date; **Répondre** opens the thread at once through `CadenceUriHandler` (Gmail's mobile site, as for the Gmail links of 1.15.2). Every decision leaves after the 4.5 s undo window through the deferred calls (key `triage-mail:<uid>`, one `idempotency_key` per gesture), so it is replayed offline and refused once (409) if the web decided first.

## « Trier mes mails » deck

A button « Trier mes mails (n) » at the top of « À trier » (only when there are mail cards) opens the mail cards as a full-screen deck, one card at a time: sender and date, subject, the agent's summary, the appointment when there is one, the draft excerpt.

- **Main button = the agent's advice**, done in one tap (rules in `frontend/components/Triage/mailDeck.ts` and `android/.../triage/MailDeck.kt`, same tests): `task` (or no advice) creates the suggested task (name, due date) at once; `reply` opens the thread in Gmail and decides `reply`; `read` opens it in Gmail and decides `dismiss`; `event` (with a start) decides `event`. An address outside Gmail is never opened: the advice falls back to the task.
- **Secondary buttons**: « Modifier la tâche » (or « Tâche ») opens the task form, « Répondre » (when the advice is not a reply), « Plus tard », « Ignorer »; then « Ouvrir le mail » (Gmail, same link as the cards), « Discuter » (only when the Hermes plugin has a page, see Hermes contract), « Passer » (the card goes to the end of the deck), « Archiver dans Gmail » when the gateway is set.
- **After each decision** the card leaves with a short animation (none with reduced motion) and the next comes in; the last decision waits before it is sent, so « Annuler » brings that card back first. Web: held until the next decision, 5 s, or closing the deck; Android: the triage undo window (4.5 s, deferred calls, works offline). A decision that fails puts its card back; one settled elsewhere (409) is dropped with « Déjà traité ailleurs. ».
- **End**: « Tout est trié » and a button back to « À trier ».
- **Web keys**: Entrée or → follows the advice, ← puts off, ↓ skips, Ctrl/⌘+Z undoes, Échap closes (or closes the task form); keys are ignored while typing in the form. The deck is a modal dialog; the page under it is not rendered.
- **Web deck v2** (2026-11-13, `frontend/components/Triage/MailDeck.tsx`, rules `deckButtons` and `deckProgress` in `mailDeck.ts`): progress « 4 / 17 » with a thin bar (cards decided since the deck opened). The card shows `action_error` on top (« Le brouillon n’a pas pu être préparé (code) »), sender · date, subject, the multiline summary, the complete mail as plain text (folded to 5 lines under « Lire le mail », then fully expanded with « Réduire » to fold it again), « Ouvrir dans Gmail », then the draft body quoted. One row of 2 to 5 big buttons from `options` in their order (Brouillon, Répondre, Tâche, Agenda, Plus tard, Archiver, Ignorer, with their icons; Tâche shows the task name, Agenda the time); `recommended` is framed and tinted, with no advice sentence, and none is highlighted without it. Répondre (`reply`, only from an older card) opens Gmail, as does Ignorer on a `read` card without excerpt (shown as « Lire »); a `reply` option outside Gmail and an `event` without start are dropped. Below, quiet: « Répondre par un mot » (a field, Entrée or « Envoyer » sends `note`, the card leaves with « Renvoyé au Trieur »), « Discuter » (Hermes plugin), « Passer », « Annuler ». Footer status: « Brouillon en préparation dans Gmail », « Archivage demandé », and the earlier ones. Keys: Entrée or → = `recommended` (nothing without it), 1–5 = that button, ← = `later`, ↓ = pass, Ctrl/⌘+Z = undo, Échap closes the note field, then the deck. « Archiver dans Gmail » (the `archive` flag) shows only on a card without an Archiver choice, and is sent only with `task`, `reply`, `event` and `dismiss`. A card without `options` (kept from before) gets today's advice first, then Tâche, Répondre, Plus tard, Ignorer. The task form (« Modifier la tâche ») is gone from the deck; it stays on the « À trier » card.
- **Android gestures**: swipe right follows the advice, left puts off (TalkBack has both as custom actions); back closes the deck.
- **Android deck v2** (1.31.0, `ui/triage/MailDeckScreen.kt`, rules in `triage/MailDeck.kt`, tests `MailDeckTest`): a card with `options` shows them in one row of 2 to 5 big buttons (Brouillon, Répondre, Tâche, Agenda, Plus tard, Archiver, Ignorer); `recommended` is framed and tinted and answers the right swipe. Only Répondre opens Gmail; draft and archive send their decision and say so in a snackbar. The excerpt is readable on the card (« Lire le mail »), the draft body is quoted, `action_error` shows on top. « Répondre par un mot » sends `note` (1 to 500 characters, the card leaves); « Annuler » undoes the last decision while its 4.5 s window is open. Progress « n / N » counts the cards decided since the deck opened. A card without `options` keeps the 1.17 buttons. The `archive` flag is sent only with `task`, `reply`, `event` and `dismiss` (the server refuses it elsewhere). The web deck v2 is built (above).

## Task from a mail, delete, open the mail (2026-11-15)

- **Task with a day or a horizon.** The agent may fill `suggestion.horizon` besides `due_date`. The Tâche button shows name and moment; « Modifier la tâche » (always present in the deck, web and Android) opens the form: name, date, and five horizon chips (Cette semaine, Semaine prochaine, Ce mois-ci, Mois prochain, Un jour); picking a date clears the horizon and the other way round. Web `MailTaskForm.tsx` / `mailDeck.ts` `taskPayload`, Android `MailTaskSheet` / `MailDeck.taskPayload`.
- **Delete.** Decision `trash` (above), « Supprimer » in the deck (button when the agent lists it, else a quiet button next to « Passer ») and on the « À trier » card. Hermes side to build: `trash` actions in `mail_actions_sync`, then `report_mail_action`.
- **Android opens Gmail in the browser, not the app.** The Gmail app ignores the `#…` route of a Gmail address and opens its inbox (verified 2026-11-10, `links/GmailLinks.kt`); the mobile site is the only way to land on the thread. The app can be opened without the thread (launch intent), not on the mail.

## Sort now (2026-11-15)

- **« Relever les mails »** (place `mail` of the plugin run actions, `docs/46-plugins.md`): in the « À trier » header next to « Trier mes mails » (shown even with no mail card) and at the end of the deck, web and Android. The Hermes plugin 3.8.0 starts its « Résumé des mails » job at once (setting `mailJob`, Hermes API `POST /p/<profile>/api/jobs/<id>/run`, run on the next tick, about a minute); new cards then arrive as usual, with the « N mails à trier » notification. A job already queued or running, or started less than two minutes ago, is not started again. On the Hermes side `tri_prep.py` does not wake the agent when there is no new thread and no note to read again, so a press with nothing new costs no token.
- **One mail at a time.** The « N mails à archiver » screen that opened the deck was removed on 2026-12-21, web and Android: every mail is decided on its own card.

## Contract v2

Built on the server on 2026-11-13 (`backend/modules/triage/mail.js`, `core/mail.js`, MCP `mailTools.js`, migration `20261113170000`); web and Android still to build, see « Clients ». Everything is additive: a card proposed without the new fields and the existing decisions behave as before.

**The user swipes through the whole inbox.** Per mail the agent offers 2 to 5 decisions, recommends one, and the user picks: the recommended one is highlighted, archiving happens only when the user presses Archive, a draft is created in the background, and a free-text answer goes back to the agent.

### Choices (`propose_mail`)

| Field | |
|---|---|
| `options` | 2 to 5 of `draft \| task \| event \| later \| archive \| trash \| dismiss`, distinct, in display order. `reply` is not offered. |
| `recommended` | One of `options`. Optional (no highlight without it). |
| `draft` | `{ body }`, 1 to 4000 characters of plain text. Required with the `draft` option, refused without it. |
| `excerpt` | Complete mail, at most 20,000 input characters (refused above). The server converts HTML to plain text before storage and when reading older cards: tags removed, `<br>`, `</p>`, `</div>` and `<li>` become line breaks, HTML entities are decoded, repeated spaces reduced, and at most two consecutive empty lines kept. Clients always render plain text, folded by default and fully readable without leaving Cadence. |

Without `options`, the choices come from the old `suggestion` and are stored the same way: `task` → `task, later, dismiss` (recommended `task`); `reply` → `reply, task, later, dismiss` (recommended `reply`); `read` → `dismiss, task, later` (recommended `dismiss`); `event` → `event, task, later, dismiss` (recommended `event`); no suggestion → `task, later, dismiss`. The `reply` value comes only from this derivation, never from input.

Text is cleaned as before (control and invisible characters dropped). The summary, full mail and draft body keep their line breaks.

The summary column is `STRING(500)`. Migration `20261120085719-widen-mail-summary` widens existing PostgreSQL columns; SQLite already ignores declared string lengths, so it keeps the existing table and its constraints. Rollback keeps the wider column to preserve saved summaries.

### Decisions (`POST /triage/mail/:uid/decide`)

| Decision | Effect |
|---|---|
| `draft` | Card done, `action: { type: draft, state: requested }`. Refused (400) when the card has no draft body. Cadence does not call Gmail: Hermes creates the draft from `draft.body`. |
| `archive` | Card done, `action: { type: archive, state: requested }`. Cadence does not call Gmail: Hermes archives the thread. Refused with the `archive` flag (400). |
| `trash` | Card done, `action: { type: trash, state: requested }`: Cadence does not call Gmail, Hermes moves the thread to the Gmail trash and reports with `report_mail_action` (`type: trash`). Refused with the `archive` flag (400). Offered as an option (`options` may list `trash`) and always available in the clients as a quiet « Supprimer » button. A failed trash reopens the card like a failed archive. |
| `note` | `payload.text`, 1 to 500 characters (400 otherwise). Card state `reviewing`: hidden from the deck, `note: { text }` kept on the card, `mail.decided` emitted with the note in `data.mail.note`. A decision on a card waiting for the agent answers 409. |

The existing decisions are unchanged, and the legacy `archive: true` flag is still accepted. Every new decision keeps the rules of the other decisions: one order at a time, `idempotency_key`, 409 when settled elsewhere, the event in `mail.decided`. A decision that settles the card (any but `later` and `note`) clears a failed action left on it; `draft` and `archive` set their own.

### Reporting the action (`report_mail_action`, MCP)

`account`, `thread_id`, `type` (`draft`, `archive` or `trash`), `ok` (boolean), `draft_url?` (`https://mail.google.com/…`, `draft` with `ok: true` only), `error?` (a code: lowercase letters and underscores, at most 40 characters, `ok: false` only).

- `ok: true` → `action: { type, state: done, draft_url? }`; an archive also sets `archived_at`.
- `ok: false` → the card is reopened: `status: pending`, `decision` cleared, `action: { type, state: failed }`, `action_error: <code>`. The user sees the error and can press the action again.
- The same report again is answered as it is (not an error). A report that contradicts the recorded result is refused (409), as is a report for an action never requested on the card (409).

### Listing and the agent's second pass

- `list_mail_cards` returns, besides the earlier fields: `options`, `recommended`, `draft` (the body, for Hermes to create the draft), `excerpt`, `action`, `action_error`, `note`. Hermes sees each requested draft and archive there, and each note.
- `GET /triage` returns `options`, `recommended`, `draft`, `excerpt`, `action` and `action_error` in each mail item's `payload`.
- A new `propose_mail` for a thread in `reviewing` replaces the card: open again, new choices and text, the note cleared. A `requested` action still waiting for its report survives the reopen, so the report still finds it.

### Storage

Table `mail_items`, migration `20261113170000` (`safe*` helpers, SQLite and PostgreSQL): `options` (JSON), `recommended` (string 16), `draft` (JSON `{ body }`), `excerpt` (text), `note` (JSON `{ text }`), `action` (JSON), `action_error` (string 64). `status` gains `reviewing`, `decision` gains `draft`, `archive` and `note`. Retention is unchanged: a card done is deleted 30 days after its decision.

### Clients

The « Trier mes mails » decks of the web and Android show the choices, the excerpt, the draft, the note field and the action error (see « Trier mes mails » deck). The cards of the « À trier » list (web `MailCard.tsx`, Android `MailCards.kt`) still show the earlier buttons and ignore the new fields; a card with `options` works there with those buttons.

## Notification « N mails à trier »

When an agent creates or reopens a mail card (`propose_mail`), a per-user timer starts (2 minutes, `MAIL_READY_DELAY_MS`, `backend/modules/triage/mailReady.js`); each further card in the burst restarts it. When it fires, the cards with status `pending` are counted: none, and nothing is sent; otherwise the user's unread `mail_ready` notifications are dismissed and one is created: type `mail_ready`, title in the account's language: « 1 mail à trier » / « N mails à trier » for French, "1 mail to sort" / "N mails to sort" otherwise, level `info`, `sources` `desktop` and `mobile`, `data` `{ kind: 'mail_ready', count: N }`. A failure is logged (« Mail ready notification failed ») and never fails `propose_mail`. The web notification opens `/triage?deck=mail`, which opens the deck at once when mail cards wait, then drops the parameter.

## Unsubscribe (2026-12-21)

- **Card field.** `propose_mail` accepts `unsubscribe: { mode, url }`, copied by the gateway from the mail's `List-Unsubscribe` / `List-Unsubscribe-Post` headers, never by the agent nor from the mail's text. `mode` is `one_click` (the sender accepts a POST, RFC 8058) or `link`. Only an `https` address of a named host, without credentials or port, is kept; anything else is dropped and the card has no button. Column `mail_items.unsubscribe` (JSON, migration `20261221150000`).
- **Decision `unsubscribe`** (400 on a card without the field, refused with the `archive` flag): card done, `action: { type: unsubscribe, state: requested }`. Cadence calls neither the sender nor Gmail. With `one_click` the gateway reads the address again in Gmail, sends the request, then archives the thread; with `link` the client opens the page in a new tab at the press and the gateway only archives the thread.
- **Report.** `report_mail_action` with `type: unsubscribe`. `ok: true` also sets `archived_at`. `ok: false` reopens the card and turns `mode` into `link`, so the next press opens the sender's page.
- **Clients.** « Se désabonner » on the deck and on the list card, web and Android, only when the field is there. « Annuler » works as for the other decisions, but a page already opened stays open.

## Sender rule (2026-11-15)

- **Always archive.** `POST /api/triage/mail/:uid/decide` accepts `always_archive: true` with `decision: 'archive'`, recording `{ address, action: 'archive' }` for the card's `from_address` (lowercased, max 254 chars) in `mail_sender_rules` (unique `(user_id, address)`).
- **Auto-archive on propose.** `propose_mail` for a sender with an archive rule stores a new or `pending` card already decided `archive` with `action: { type: 'archive', state: 'requested' }` (never reopens a `done` card), omits it from `GET /api/triage`, and skips `mail_ready` notification scheduling. `list_mail_cards` includes `sender_rules: [{ address, action }]`.
- **Manage rules.** `GET /api/triage/mail/rules` lists the user's rules; `POST /api/triage/mail/rules { address }` adds one (valid email, max 254 chars); `DELETE /api/triage/mail/rules/:address` removes it.
- **Deck order.** The mail deck orders cards recommended `event` first, then `draft` (or `reply`), then `task`, then the rest, newest first inside each group.

## Out of scope

Reading a whole message, sending, attachments, IMAP or other providers, rules or filters, labels other than the inbox.

## Checks once built

- The agent proposes 3 threads: 3 cards on web and phone, none for a newsletter.
- **Tâche** creates the task with the Gmail link in its note in at most 2 taps.
- **Répondre** opens the prepared draft in Gmail.
- With the gateway set, « Archiver » removes the thread from the Gmail inbox; without it, the option is absent and no request leaves Cadence.
- A mail summary containing Markdown or a link shows as plain text.
- Decided card gone after 30 days; offline decision on the phone reaches the server once.

Server side, these are covered by `backend/tests/integration/triage-mail.test.js` (SQLite and PostgreSQL 16; the appointment tests of 2026-11-13 ran on SQLite only).
