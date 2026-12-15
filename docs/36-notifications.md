# Notifications (fork)

One voice, no guilt, set and forget. Cadence tells you when something is **due soon**, when a **reminder** you set rings, when a **deferred task becomes active**, and when someone assigns you a task or comments. It never announces that something is overdue.

**Related:** [Recurring tasks](01-recurring-tasks-behavior.md), [Webhooks](27-webhooks.md), [Offline sync](30-offline-sync.md), [Desktop client](fork/DESKTOP.md)

Code: `backend/models/notification.js` (create and deliver), `backend/utils/notificationPreferences.js` (who gets what), `backend/utils/quietHours.js`, `backend/modules/tasks/{dueTaskService,deferredTaskService,taskReminderService}.js`, `backend/modules/habits/cadence/reminderService.js`, `backend/modules/projects/dueProjectService.js`, `desktop/src-tauri/src/sync.rs`. Settings: Profile, Notifications.

## What triggers a notification

| Type (preference key) | When | Sent |
| --- | --- | --- |
| Timed tasks (`taskReminders`) | The due time, less the shared lead, of a task with a time and no `reminder_at` is reached | Once per due date, within 15 minutes of that moment, unless the shared setting is off (see [Timed tasks setting](#timed-tasks-setting)). Not for done, cancelled, archived, **Plus tard** or still-deferred tasks. These tasks get no due-soon notification. |
| Due tasks / projects (`dueTasks`, `dueProjects`) | A task without a due time, or a project, becomes due within 24 hours | **Once per due date.** While unread it is refreshed in place (same notification, same `uid` and `created_at`); if the due date moves, the unread one is updated, never destroyed and recreated. Read or dismissed ones are left alone. |
| Task reminders (`taskReminders`) | `reminder_at` is reached | Once per `reminder_at`. A recurring task shifts `reminder_at` with its due date, see below. |
| Habit reminders (`habitReminders`) | A `habit_reminder` time is reached in the user's timezone | Once per reminder per local day, see [Habit reminders](#habit-reminders). |
| Defer until (`deferUntil`) | A deferred task becomes active | Once per task per `defer_until`, and only if that date passed within the last day. |
| Task assigned, comments and mentions | Someone else acts | Immediately. |
| Google sync failed (`system`, `data.kind = google_sync`, no preference key) | A whole Google sync run fails (access revoked or expired, Google unreachable); an item Google refused does not count | Once while it keeps failing (one unread at a time), level `error`, `sources` `mobile` and `desktop`; marked read as soon as a run works again, which also takes it off the phone. A tap opens Profile › Calendars on the web (Google section with « Reconnecter Google » while a run fails) and stays unread; Android shows it under « Agenda Google » (`backend/modules/google-sync/alert.js`). |
| Mail cards waiting (`mail_ready`, no preference key) | An agent's proposed mail cards have been quiet for 2 minutes and some still wait for a decision | Once per burst, see [43-mail-triage](43-mail-triage.md). Only one unread stays. |

**Overdue is not announced.** The server no longer creates `task_overdue` or `project_overdue` notifications and sends no overdue Telegram message. The `overdueTasks` and `overdueProjects` preference keys stay in the stored preferences (nothing is renamed or migrated) but the Notifications tab hides them. Overdue notifications created before the change stay readable; the `task.overdue` and `project.overdue` webhook events are no longer produced. The daily-summary webhook and Telegram digests say **Still open** with the date the work was due, never "overdue".

## Channels and who rings

Each type has its own switches: **In-app, Push, Telegram, Apprise, Desktop**. Email is not offered (no job sends it).

- The notification row is always the record; the external channels do not depend on **In-app**. A task reminder with In-app off and Push on still rings the phone: the row is stored already read, so no badge appears.
- Server-side the chosen channels are written to the notification `sources` (`push`, `apprise`, `telegram`, `desktop`).
- **The phone owns task reminders.** Android sets the alarm itself and rings every task reminder, whatever the server did: it never reads `reminder_sent_at`, and it keeps only its own record of what it rang (per device, keyed by task uid and `reminder_at`), so an inexact alarm that fires late still rings. Two phones on one account each ring. `taskReminders.desktop` is **on by default**: the computer rings too, like the phone. A row can turn it off.
- `tasks.reminder_sent_at` is the server job's bookkeeping: the `task_reminders` job stamps it when it has handled a `reminder_at` (before sending, so a failing channel is not retried every minute), whether or not any channel was on. It does not mean anyone was notified.
- **The phone owns habit reminders too.** `habitReminders` is in-app only by default: Push, Telegram, Apprise and Desktop are off, so the phone is the one voice. Turn a channel on only if you want the server to ring there too.
- **Desktop is on by default** for task reminders, due soon (tasks and projects) and deferred-now-active, off for everything else. A stored explicit choice always wins.
- The desktop client (`desktop/`) shows a notification only when its `sources` contain `desktop`, once per notification `uid` (the last 500 uids are remembered on disk), and not before `deliver_after`. Its task reminders show the time, project, duration and note, with **Terminé** (completes the task) and **+10 min** buttons ([DESKTOP.md](fork/DESKTOP.md)).
- **Test buttons.** Profile › Notifications has a **Test** button per column (`POST /api/test-notifications/trigger` `{ channel }`). The Desktop test creates an unread row routed only to `desktop`, outside quiet hours (a test rings now); the computer shows it at its next poll (60 s by default) if the Cadence desktop app is running. It also appears in the in-app list, since that row is what the desktop client reads.
- Telegram receives due-soon items as one batch per run; push and Apprise send per notification. A channel is not repeated for the same notification within 24 hours.

## Bell and Notifications screen

The web bell and the Android Notifications screen (with their unread counts) show only what an agent asks of the user: proposals (`proposal`), mails to sort (`mail_ready`) and plugin messages (`data.pluginId`). Habit and task reminders, due dates and other notifications still ring on their channels but stay out of these lists. Both clients ask the server with `scope=agents` on `GET /api/notifications` and `GET /api/notifications/unread-count`; without it both endpoints keep every notification. The rule lives once in `backend/modules/notifications/core/agents.js`. « Mark all read » still marks every notification read.

**Only what still waits.** Both lists ask for unread notifications only (`includeRead=false`): a notification read here or on another client leaves the list at once, and « Mark all read » empties it. A notice whose work is done counts as read: before answering an agent-scoped list or count, and after a mail or decision card is decided, the server marks read the `mail_ready` notices when no mail card is pending, the `decisions_ready` notices when no decision card is pending, and a `proposal` notice whose proposal is no longer `pending` or `ready` (applied, replaced or dismissed). Marking read publishes `notification_read`, so the phone also drops its system notification. Plugin messages have no work behind them: only reading them settles them. Code: `backend/modules/notifications/settle.js`.

## Live stream

`GET /api/notifications/stream` (session or API key) is a server-sent events stream for the clients that ring on their own: one `notification` event (`id` = uid, `data` = `{ uid, type, title, message, data, level, sources, created_at }`) each time a notification routed to `desktop` or `mobile` is released, at once or when its quiet hours end, a `notification_read` event (`data` = `{ uids }`) when notifications stop being unread (read, dismissed, all marked read, or read by the plugin that sent them), so every client takes them off the screen, a `changed` event (`data` = `{ entities }`, for example `["task"]`) once a write to the user's synced data is committed, from any device, the API or an agent (published by the sync journal, `backend/modules/sync/journal.js`, coalesced over 250 ms, never for a rolled-back write), plus a `ready` event on connect and a comment every 25 s. Quiet hours never deliver a held notification that was read meanwhile. The stream is a wake-up signal: clients still read `GET /api/notifications` to decide what to show, so nothing is lost while disconnected. Code: `backend/utils/notificationStream.js` (in-process hub, one server process). The desktop client polls as soon as an event arrives ([DESKTOP.md](fork/DESKTOP.md)); Android keeps the stream open in a foreground service. The web shows a banner while an agent message is unread (`frontend/components/Notifications/AgentMessageBanner.tsx`), refreshed by the same stream. The web opens one stream per window (`frontend/utils/liveUpdates.ts`): Today (`useDay`, `useDayHabits`) rereads on `changed`, on window focus and after the stream reconnects, and `useToday` moves the page to the new day at midnight. Android starts a sync on `changed` and on `ready` after a reconnect (`LiveChange`).

**Android.** `LiveStreamService` (`android/tasks/.../live/`, foreground service of type `specialUse`) holds the stream with the account's `tt_` key while a server is connected and **Réglages › Notifications › Notifications instantanées des agents** is on (default). It starts when the app comes to the foreground, after a reboot or an app update, and stops on disconnect or when the switch is turned off; a dropped connection retries after 5 s, doubling up to 60 s, and a silence over 60 s counts as dropped. Each `notification` event whose `sources` include `mobile` becomes a notification, title and message as plain text, once per `uid` (the last 200 are remembered on the phone): `level` `warning` or `error` goes to **Agents · à décider** (high importance), `info` and `success` to **Agents · infos** (default); notifications group by `data.agent` under one summary that rings at most once per 30 s burst, with `data.agentLabel` (or « Agent ») as subtext and the level's colour. A `notification_read` event (`data: {"uids": [...]}`) removes them from the phone when they are read, dismissed or deleted anywhere. A tap opens the plugin page when `data.openPath` is `/plugins/<id>` with an optional query (passed on to the page's address), else the task of `data.taskUid`, else the app; any other path is ignored. Its own ongoing notification sits on the **Connexion aux agents** channel (minimum importance), which the user can hide; the settings page links to the battery optimisation exemption, without which Doze cuts the connection. Nothing missed while disconnected is shown later.

## Timed tasks setting

One setting per account decides whether tasks with a time ring and how early: `{ "enabled": true, "lead_minutes": 0 }`, `lead_minutes` one of 0, 5, 10, 15, 30. It lives in `ui_settings.timedReminders` (a profile save keeps it), behind `GET` and `PUT /api/notifications/timed-tasks`. Web: Profile › Notifications, **Tasks with a time**. Android: **Réglages › Notifications**; the phone keeps its last reading, sends a change at once or at the next sync when offline, and reads the server's value after each sync. A value chosen on the phone before this setting was shared is sent once. The channels stay those of `taskReminders`.

## Habit reminders

The `habit_reminders` job (every minute, `backend/modules/habits/cadence/reminderService.js`, one process at a time through `withJobLock`, off in tests and with `DISABLE_SCHEDULER=true`) reads the synced `habit_reminder` rows and creates a notification (`type: reminder`, `data.reason: habit_reminder`, message `Rappel : <habit>`, never a word about being late) when all of this holds, in the user's profile timezone:

- the reminder is enabled and its habit is active and not archived;
- the local time of the reminder was reached within the last 10 minutes (a server that was down longer misses it rather than ringing a morning reminder in the evening);
- its weekday matches `days_of_week` (empty means every day);
- the habit is not paused that day, and the JS rule engine says the habit is due: a **conditional** reminder (the default) rings only while the period still needs attention, so not once the goal is met; a non-conditional one rings on the days the habit is planned. This is the rule the phone applies to its own alarms.

Once per reminder per local day: the notification carries `data.reminderUid` and `data.date`, and a reminder that already has one for that date is skipped. The row is stored unread when In-app is on; with In-app off and no external channel nothing is created, and with only an external channel the row is stored already read. Chosen channels go to `sources`, and quiet hours hold them through `deliver_after` like any other notification. The webhook event is `habit.reminder`.

Preference key for settings screens: `habitReminders` (`inApp: true`, `push`, `telegram`, `apprise`, `desktop`: `false` by default).

## Quiet hours

`users.quiet_hours` is `{ "enabled": true, "start": "22:00", "end": "07:00" }`, read in the user's profile timezone, and may cross midnight. It is a plain profile field (`GET` and `PATCH /api/profile`, `null` clears it, anything but `HH:mm` is a 400), so the Android app can read it.

- `Notification.createNotification` always stores the in-app row immediately.
- When it holds any delivery channel and the moment falls inside the window, push, Telegram, Apprise and desktop delivery are **held**: the row gets `deliver_after` = end of the window.
- A scheduler job (`held_notifications`, every minute) sends the held ones once `deliver_after` has passed and clears the field. The desktop client reads `deliver_after` the same way and waits.
- Webhooks are not held. Reminders held overnight arrive together at the end of the window.

## Recurring tasks

When a recurring task moves to its next due date (completion, skip, move, Google sync, MCP), `reminder_at` moves by the same distance and `reminder_sent_at` is cleared so the reminder rings again.

## Setting a reminder

Web: in the task panel, **More** reveals a **Reminder** chip (shown directly once a reminder is set); the full task page has a **Reminder** card. Both send `reminder_at` (ISO instant) through `PATCH /api/task/:uid`; clearing it sends `null`. A new `reminder_at` re-arms the reminder.

## Sync notes

`reminder_at` and `reminder_sent_at` reach clients through the normal task sync. `reminder_sent_at` is a server-only field (`serverFields` in `backend/modules/sync/registry.js`): a device cannot push it, and the sync module clears it when a push changes `reminder_at`, so the server job handles the new time. Clients must not use it to silence their own alarms. `quiet_hours` is read through `GET /api/profile` and is not an entity of `/api/v1/sync`.

## Android: everything with a time can ring

The phone rings, one voice, calmly. Quiet hours (`users.quiet_hours`, read through the profile) hold every alarm below until the window ends, exactly as for task reminders. Settings: **Réglages › Notifications** (timed tasks, calendar events with a switch per calendar, habits, quiet hours read-only) and, per calendar, **Réglages › Agendas** and the Agenda options sheet (chip **Notifications**, on by default).

- **Timed tasks.** A task with a due **time** and no `reminder_at` rings at that time. Setting **Rappeler les tâches à heure fixe** (on by default, shared with the server) with a lead: at the time, 5, 10, 15 or 30 minutes before (default: at the time). An explicit `reminder_at` wins and replaces it. A recurring timed task rings for **each occurrence** inside the 14-day alarm horizon. Never for **Plus tard** (`someday`) tasks, done or cancelled ones, or an occurrence before the task's defer date. A timed alarm missed while the phone was off rings only within the next 15 minutes; an explicit reminder still catches up for 24 hours. The notification keeps **Terminer** (only for the stored occurrence, not a future one) and two snooze actions: **À la fin** (at the due time plus the estimated minutes; only for a timed task with an estimate, absent when less than 5 minutes remain) or **10 min** otherwise, then **Demain** (same clock time tomorrow). Three actions at most, so **1 h** is gone. Each snooze is local to the phone and respects quiet hours (`TaskSnoozeRules`).
- **Tasks placed in the day plan.** A task placed at a time in the day plan (`daily_plan_items.start_minute`, web Today or Android) rings at that time, with the same setting and lead as timed tasks, even without a due time (an item without a time does not ring). Same exclusions: done, cancelled, **Plus tard**, a done occurrence of a series, and an explicit `reminder_at` wins. The plan is not an offline-sync entity, so the phone reads `GET /api/v1/daily-plan?date=` for today and tomorrow after each successful sync and keeps that last reading on the device (alarms survive offline and reboots); a placement moved or removed on the web moves or drops the alarm at the next sync (every 15 minutes, or when the app comes to the foreground). A task that has both a due time and a placement at another time rings at both. Logic: `android/tasks/.../reminder/PlanSlots.kt`, `PlanSlotsStore.kt`, `ReminderPlan.planMarkers`. The server rings timed tasks on its own channels (desktop by default) with the same switch and lead, but does not ring day-plan placements.
- **Device calendar events.** Setting **Rappeler les événements** (on by default, lead 10 minutes before; same choices as above). Each calendar has its own **Notifications** switch (on by default); a calendar that is hidden everywhere never rings, an event copied on several calendars rings once (same rule as the lists), and a hidden or done occurrence stays silent. All-day events do not ring; the optional **Résumé des journées entières à 8 h** (off by default) posts one notification each morning listing them. The event is read again when the alarm fires: moved, deleted, hidden or done events stay silent. Actions: **Ouvrir l'agenda** and **Fait** (marks the occurrence done in Cadence only, like the checkbox; absent when "Cocher un événement" is off). Two snooze actions follow: **À la fin** re-rings at the event's end (absent when the event ends in under 5 minutes, and for all-day events), **10 min** re-rings 10 minutes later; both respect quiet hours, and the re-rung notification reads the event again (silent if it is done, hidden, moved or deleted).
- **Habits.** A habit with a reminder time already has an enabled reminder (default). Nothing else changed; habit alarms keep their 15-minute inexact window.
- **When alarms are set again.** At app start, after a sync, when the calendar provider changes (a `ContentObserver` on `CalendarContract` while the app process lives), every 6 hours by a refresh alarm that wakes the process, and after a reboot, an app update, a time or time zone change, or a change of the exact-alarm permission.
- **Exact or windowed.** Task and event alarms are exact when Android allows it (permission **Alarmes et rappels** granted by the user, **Réglages › Notifications › Heure exacte**; always on Android 11 and earlier); otherwise an inexact alarm from one minute before that still rings while the phone sleeps (`setAndAllowWhileIdle`): a plain window waited for Doze to end, so a 6:00 event rang after it had started and was dropped. The app never asks for it at install.

Notifications use the "Rappels de tâches" and "Événements d'agenda" channels, and never speak of lateness.

