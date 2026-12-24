# Projects - Behavior Rules

This document explains how projects work in Cadence from a user behavior perspective. For technical implementation details, see the backend code in `/backend/modules/projects/` and frontend components in `/frontend/components/Project/`.

---

## Overview

**Projects** are containers for organizing related tasks and notes in Cadence. They sit in the middle of the hierarchy (Areas > Projects > Tasks) and provide a focused workspace for achieving specific goals.

**Key characteristics:**
- Group related tasks and notes together
- Track progress and completion percentage
- Can belong to an Area for higher-level organization
- Support collaboration through sharing
- Have status lifecycle (Planned → In Progress → Done)
- Can be pinned to sidebar for quick access
- Support tags, priorities, and due dates

**URL:** `/project/:uid`

---

## Core Principles

1. **Projects are optional containers**
   - Tasks and notes can exist without projects (orphaned)
   - But projects help organize work into logical groupings

2. **Projects don't cascade delete**
   - Deleting a project orphans its tasks/notes, doesn't delete them
   - This prevents accidental data loss

3. **Projects track progress automatically**
   - Completion percentage calculated from child tasks
   - "Stalled" detection for projects with no active tasks

4. **Projects can be shared**
   - Share with other users or with a whole group (read-only or read-write)
   - The recipient has to accept the invitation before they see anything
   - Shared project access extends to all tasks/notes within

5. **Projects can become templates**
   - Save a project as a reusable template and start new projects from it (see [Project Templates](#project-templates))

---

## Hierarchy

```
Areas (highest level - life domains)
  └── Projects (mid level - specific goals/initiatives)
        ├── Tasks (actionable items)
        └── Notes (reference material)
```

**Example:**
```
Area: "Personal"
  └── Project: "Home Renovation"
        ├── Task: "Get quotes from contractors"
        ├── Task: "Choose paint colors"
        └── Note: "Inspiration photos from Pinterest"
```

---

## Project Properties

### Basic Information

1. **Name** (required)
   - The project title
   - Example: "Q1 Marketing Campaign", "Home Renovation", "Learn Spanish"

2. **Description** (optional)
   - Longer explanation of the project's purpose
   - Supports multi-line text
   - Displayed at top of project page

3. **UID** (auto-generated)
   - Unique identifier for the project
   - Used in URLs: `/project/:uid`
   - Cannot be changed

4. **Start** (optional)
   - When the project begins: a day, optionally with a time
   - Same API shape as tasks: `start_date` (YYYY-MM-DD) and `start_time` (HH:mm) in the user's timezone, stored in `start_date_at`
   - Shown and edited in the project's overview panel; the page header says "Starts" while the start is ahead and nothing once it has passed
   - Cannot be after the project's due date in the web UI

### Organization

4. **Area** (optional)
   - Parent area this project belongs to
   - Used for high-level grouping
   - Can be changed or removed
   - Examples: "Work", "Personal", "Health"
   - Only an area you own or that is shared with you read-write can be picked; anything else is refused with `400 Invalid area.`

5. **Goal** (optional)
   - Links the project to a specific goal within its area
   - Set via the Goal section (flag icon) in the project modal - area must be selected first
   - Stored as `goal_id`; set to `null` when "No goal" is selected
   - If the linked goal is deleted, `goal_id` is set to `null` automatically (SET NULL)
   - Same rule as the area: the goal must be yours or shared with you read-write (`400 Invalid goal.` otherwise). Keeping the current area or goal on save is always allowed

6. **Maintenance flag** (`is_maintenance`, boolean, default: `false`)
   - Marks the project as ongoing maintenance work rather than goal-directed progress
   - Mutually exclusive with `goal_id`: a project is either linked to a goal, maintenance, or unlinked
   - Displayed in a dedicated "Maintenance" bucket on the Area detail page

7. **Tags** (optional)
   - Flexible categorization system
   - Multiple tags supported: `#q1`, `#urgent`, `#client-work`
   - Tags created automatically when used
   - Shared across projects, tasks, and notes

### Status and Lifecycle

8. **Status** (required, default: `not_started`)
   - **Planned**: Future project, not started yet
   - **Not Started**: Ready to begin but not yet started
   - **In Progress**: Currently being worked on
   - **Waiting**: Blocked or waiting on external dependency
   - **Done**: Project completed successfully
   - **Cancelled**: shown as **Abandonné** (fr) — a decision to stop
   - **Paused**: set aside to pick up later; paused projects form the **Stash**, a filter on the Projects page (web) and a group of the Projects tab (Android), counted as "N active · N in the stash". Paused projects send no due notification
   - **Archived**: kept for reference, hidden from project lists and due checks; reachable through the closed-projects filter (web) or toggle (Android)
   - Added by migration `20261031200000`; synced as the project `status` field

9. **Priority** (optional)
   - 0 = None (default)
   - 1 = Medium
   - 2 = High
   - Visual indicator in UI (colored dot)

10. **Due Date** (optional)
    - When the project should be completed
    - Triggers notifications when approaching or overdue
    - Displayed in project cards and detail view

11. **Next action** (optional, `next_task_uid`)
    - One open task of the project that the user picked as "what to do next"
    - Set from the project page: right-click a task row (Minimal) and tick **Next action**; tick it again to clear. The API takes `next_task_uid` on `PATCH /api/project/:uid` (`null` clears it)
    - Must be an open task of that project (not done, archived or cancelled, not another project's); anything else is a 400
    - Cleared automatically, on every write path, when the task is done, archived, cancelled, deleted or moved to another project
    - The project page header and the project cards show *Next action: title*. When nothing is picked, the project page falls back on its automatic suggestion (the Insights "next best action"); cards show nothing
    - Today's Suggested list shows only that task for a project that has a pick (its other tasks are not suggested; tasks already in progress, due or overdue still show in their own sections). A project without a pick behaves as before
    - Part of the offline sync project fields (`next_task_uid`); the project list and page responses add `next_task: { uid, name }` while the task is open

### Display and Organization

11. **Pin to Sidebar** (boolean, default: `false`)
    - Pins project to left sidebar for quick access
    - Pinned projects show in the **Pinned** block at the very top of the sidebar ([32-sidebar.md](32-sidebar.md)); the pin button on a sidebar project row pins it in one click
    - Android: pinned projects and notes head the list switcher opened from the Tasks title (tap opens, long press unpins)
    - On the project page, **Pin** / **Pinned** lives in the header's **…** menu (rare action); a past due date in the header reads "Due 20 Sep" in the normal text colour, never red
    - Useful for currently active projects

12. **Icon** (optional, `icon`)
    - Icon id from the shared set, see `frontend/constants/entityIcons.ts` and `HabitIconRegistry.kt` on Android
    - Lowercase kebab-case, 40 characters max; `null` or `""` clears it
    - The server stores the id only; an unknown id falls back to the default glyph

12. **Banner Image** (optional)
    - Visual header image for the project
    - Uploaded via image picker
    - Displayed as a wide banner at the top of the project page, on the web and on Android; the project's colored icon stays below it, and the list view shows the icon, not the photo
    - Android reads the banner through sync (`image_url`) and only shows it; it is uploaded, edited or removed on the web

### Task Display Preferences

13. **Show Completed Tasks** (boolean, default: `false`)
    - Controls whether completed tasks are visible
    - Per-project setting
    - Helps reduce clutter on active projects

14. **Task Sort Order** (string, default: `created_at:desc`)
    - How tasks are sorted within the project
    - Options: `created_at:asc`, `created_at:desc`, `due_date:asc`, `priority:desc`, etc.
    - Per-project preference

---

## Calculated Properties

These properties are computed automatically based on project content:

### Task Status Tracking

**task_status** object:
- `total`: Total number of tasks in project
- `done`: Count of completed tasks
- `in_progress`: Count of tasks currently being worked on
- `not_started`: Count of tasks not yet started

**Example:**
```json
{
  "total": 10,
  "done": 6,
  "in_progress": 3,
  "not_started": 1
}
```

### Completion Percentage

**completion_percentage**: `0-100`
- Calculated as: `(done / total) * 100`
- Rounded to whole number
- Shows `0%` if project has no tasks
- Based on parent tasks only (subtasks don't count separately)

### Stalled Detection

**is_stalled**: `true | false`
- A project is "stalled" when:
  - Status is `in_progress` OR `planned`
  - AND has zero active tasks (no "in_progress" or "not_started" tasks)
- Indicates projects that need attention
- Surfaced in Productivity Assistant

**Example scenarios:**
- ✅ Status: `in_progress`, Tasks: 5 (3 done, 2 not_started) → NOT stalled
- ❌ Status: `in_progress`, Tasks: 5 (all done) → STALLED
- ✅ Status: `done`, Tasks: 5 (all done) → NOT stalled (done projects can't be stalled)
- ❌ Status: `planned`, Tasks: 0 → STALLED

### Sharing Metadata

**share_count**: Number of users who accepted access to the project
**is_shared**: `true` once the project is shared with anyone, including invitations not accepted yet

---

## Project Lifecycle

### Creating a Project

**Ways to create:**
1. Click "New Project" button on Projects page
2. Use `+Project` syntax in Inbox and convert
3. Create via modal when adding task/note

**Required fields:**
- Name

**Default values:**
- Status: `not_started`
- Pin to sidebar: `false`
- Show completed tasks: `false`
- Task sort order: `created_at:desc`

**Auto-generated:**
- UID (unique identifier)
- Timestamps (created_at, updated_at)

### Editing a Project

**What you can edit:**
- All basic properties (name, description, area, status, priority, due date)
- Tags (add/remove)
- Banner image (upload/change/remove)
- Display preferences (pin, show completed, sort order)

**What you cannot edit:**
- UID
- User ID (owner)
- Created timestamp

**Who can edit:**
- Project owner (full access)
- Users with read-write (`rw`) share access
- Admin users

### Changing Status

**Status transitions:**
- Any status can change to any other status (no enforced workflow)
- Common flows:
  - `planned` → `in_progress` → `done`
  - `not_started` → `in_progress` → `done`
  - `in_progress` → `waiting` → `in_progress`
  - `in_progress` → `cancelled`

**Effects of status change:**
- Affects "active projects" filter (planned/in_progress/waiting)
- Affects stalled detection
- Updates last modified timestamp
- Moving to `done` records `completed_at`; moving away from `done` clears it (a model `beforeSave` hook, so REST, MCP and every other write path behave the same). Cancelled projects get no `completed_at`.

### Completing a Project

- The project page has a **Complete** button (it turns into **Reopen** once the project is done), and picking **Completed** in any status menu does the same.
- If the project still has open tasks, a dialog asks whether to **mark them done too** or **leave them open**. Recurring task patterns are never completed this way: they keep their schedule.
- API: `POST /api/project/:uid/complete` with `{ "complete_open_tasks": true|false }` returns `{ project, completed_tasks }`. Requires write access. Open tasks are those not done, archived or cancelled, with `recurrence_type = 'none'`; each is updated on its own so task hooks (webhooks) still fire.
- The project page shows "Completed <date>" in place of the due date countdown.

### Completed Projects History

- `/projects/completed` (the **History** button on the Projects page) lists done projects newest first, grouped by year and then month of `completed_at`.
- Each row shows the area, tasks done out of total, how many days the project took (created to completed) and a **Reopen** action, which sets the status back to `in_progress`.
- **Show cancelled** adds cancelled projects, dated by their last update. The choice is remembered per browser.
- Projects that were already done before `completed_at` existed were backfilled from `updated_at` by the migration.
- On an Area page, done and cancelled projects fold into a collapsed **Finished (n)** section below the active ones.

### Deleting a Project

**What happens:**
1. Project record is deleted from database
2. **Tasks belonging to project are CASCADE DELETED** (including all subtasks)
3. **Task attachments are deleted** from disk
4. **Project cover image is deleted** from disk
5. **Notes belonging to project are orphaned** (project_id set to null)
6. Project tags associations are removed
7. Share permissions are deleted

**What IS deleted:**
- Tasks and all their subtasks
- Task attachments (files removed from disk)
- Project cover image (file removed from disk)
- Task events and recurring completions
- Task tag associations

**What is NOT deleted:**
- Notes (they become orphaned, as they are reference material)
- Tags (they remain in system for other resources)
- Area (parent area is unaffected)

**Who can delete:**
- Project owner only
- Admin users

**No undo:**
- Deletion is permanent
- All tasks and files are irrecoverably deleted
- Use status `cancelled` if you want to preserve but deactivate

---

## Areas and Projects

### What is an Area?

An **Area** is a top-level category representing a life domain or responsibility area. Examples:
- Personal
- Work
- Health
- Finance
- Learning

### Relationship

**Projects belong to Areas (optional):**
- One project can belong to one area
- A project can have no area (orphaned)
- An area can have multiple projects
- Deleting an area orphans its projects (doesn't delete them)

### Grouping

**On Projects page:**
- Projects can be grouped by area (`?grouped=true`)
- Shows "No Area" group for orphaned projects
- Useful for high-level overview of work

**Example grouped view:**
```
Work
  ├── Q1 Marketing Campaign
  ├── Website Redesign
  └── Client Onboarding

Personal
  ├── Home Renovation
  └── Learn Spanish

No Area
  └── Random Ideas
```

### Custom Order

**On Projects page:**
- Pick **Custom** in the sort menu, then drag a card or row to move it (cards and list view both work; on touch, press and hold first)
- The order is personal: each user keeps their own, stored in `user_project_orders` (one row per user and project), so a shared project can sit in a different place for each member
- Projects that have not been placed yet (new ones) show at the top, newest first; any drag saves a position for every project
- With filters or search active, only the visible projects move; hidden projects keep their slots
- API: `PUT /api/projects/order` with `{ "project_uids": [...] }` replaces the whole order; `GET /api/projects` returns `sort_position` (or `null`) on each project

---

## Sub-projects

A project can have a **parent project** it owns. Use it to split a big project into smaller ones (`projects.parent_project_id`).

- Any depth: a sub-project can have sub-projects of its own.
- **Area follows the parent.** A sub-project always sits in its parent's area. The area it is sent is ignored, and the Area picker is locked while a parent is chosen. Moving a parent to another area moves all of its sub-projects, at any depth, with it.
- **Cycles are refused.** A project cannot become its own parent or be placed under one of its own sub-projects. A parent owned by someone else is refused too.
- **Only the owner** can set or clear the parent. Sharing is not inherited: sharing a parent does not share its sub-projects.
- **Own tasks stay separate.** A project page shows only its own tasks, plus a **Sub-projects** list above them: one row per direct sub-project with its icon, name and open task count (not done, archived or cancelled), opening it on click. Sub-project tasks are not merged into the parent.
- **Breadcrumb.** A sub-project page reads Projects (or the root's area) › each parent, root first › the sub-project, every parent a link.
- **Deleting a parent** keeps its sub-projects; they become top-level projects.
- The project list and sidebar show sub-projects indented under their parent. In dropdowns they read "Parent / Child".
- API and MCP: `parent_project_uid` on create and update (`null` detaches). Lists and project pages return `parent_project_uid`; the project page also returns `SubProjects` (direct children the viewer can see: `uid`, `name`, `status`, `icon`, `open_tasks_count`).
- Backups carry `parent_project_uid`; on import the parent links are set after every project exists.

---

## Timeline View

The project page has four tabs above the tasks: **Tasks** (the list), **Outline** (see [Outline View](#outline-view)), **Board** (free columns, see [Board View](#board-view)) and **Timeline** (a Gantt chart). The chosen tab is remembered per browser. In Minimal, a **Calendar** tab (a month of the tasks by due date, drag to change the due date) is added, and the List, Outline, Board and Calendar choice is remembered for each project in `ui_settings.viewTypes` (see [Lists, Board or Calendar](08-views-system.md#list-board-or-calendar-minimal)).

- **Bars** run from a task's start date to its due date. A task with only a due date shows as a diamond; one with only a start shows as a short faded bar. A task planned for a week (`week_of`) or a month (`month_of`) without exact dates shows as a hatched bar over that whole week or month. Tasks with none of these sit in a "No dates yet" tray under the chart.
- **Scheduling:** drag a bar to move both dates, drag either end to change one, drag a diamond to move the due date. Times of day are kept. A hatched bar moves by whole weeks or months (`week_of` / `month_of`). Drag a task from the tray onto a day to give it that day as start and due. Clicking a bar opens the task.
- **Arrows** show "blocks" relations between the project's tasks (`task_links` on `GET /api/project/:uid`, as `{ uid, from_uid, to_uid }`).
- **Linking:** hovering the chart shows a dot at the end of each bar; drag it onto another task's row to make the first task block the second. Click an arrow, then **Remove the link**. Read-only viewers get neither. Linking or moving a task pushes the tasks it blocks later when they no longer follow it, at the day, week or month grain (see [Blocked tasks follow their blocker](00-tasks-behavior.md#blocked-tasks-follow-their-blocker)); the chart is read again and a toast names the tasks that moved.
- **Highlight the path** marks the chain of blocking tasks that sets the finish (from the linked task that ends last, back through the blocker that ends latest) and shows spare days on open tasks off that chain: days until what they block starts, or until the project's due date.
- **Colour:** status (default), priority (red, amber, blue) or the first tag's colour. Done tasks, overdue ones and the highlighted path keep their own colours. The choice is remembered per browser.
- **Scale:** Days, Weeks or Months. A line marks today, dashed lines mark the project's start and due date, and open tasks past their due date are orange.
- A summary row on top runs from the earliest start to the latest finish of the tasks on the chart, with a diamond on the target date of the project's goal.
- The chart follows the page's status filter and search.

## Outline View

The **Outline** tab (both densities) shows the project's tasks and their subtasks as one indented list of editable lines, driven from the keyboard:

- **Enter** saves the line and opens a new one below at the same level (a subtask line opens a subtask of the same parent); typing a name and pressing **Enter** creates the task there and opens the next line. **Escape**, or **Backspace** on an empty line, drops it. **+ Add task** at the foot adds a line at the end (the header **Add** button is hidden on this tab).
- **Tab** makes a task a subtask of the task above it; **Shift+Tab** lifts a subtask back out, right after its former parent. One level only, as everywhere else: a task that has subtasks of its own does not indent.
- **Alt+↑ / Alt+↓** move a line among its siblings: for tasks this saves the project's order (the synced `tasks.order`, the order Android shows too) without changing the list's sort; for subtasks it rewrites the order of all the parent's subtasks as the server holds them, so none is dropped.
- **↑ / ↓** move between lines; the checkbox completes or reopens a task; leaving a line saves its new name.
- Read-only viewers get the outline without editing. In a TODO.md project only new lines and ticks are written (names, indentation and order belong to the file).
- The outline follows the page's status filter and search, and always shows the project's order: tasks never placed first, newest first, then by `order` (subtasks never placed first, oldest first). In Minimal the choice is remembered per project in `ui_settings.viewTypes` (`outline`). Logic: `frontend/components/Project/ProjectOutline.tsx`, using the existing task endpoints (`POST /api/task`, `PATCH /api/task/:uid` with `parent_task_id` or `subtasks`, `PUT /api/tasks/order`).

## Board View

The **Board** tab shows the project's tasks in columns the project defines itself (sections, like TickTick columns), separate from task status.

- The first column, **Unsectioned**, holds every task without a section. It cannot be renamed, moved or deleted.
- **Add column** at the end of the board adds a column at the right. Each column's menu can **rename** it (or double-click the name), **add a column to the left or right**, **move it left or right**, and **delete** it after a confirmation. Deleting a column never deletes tasks: they go back to Unsectioned.
- **Drag a card** to another column to move the task there, or onto another card to put it just above that card (in the same column this reorders it). Dropping on the column's empty space puts it at the end. Clicking a card opens the task.
- **Card order** is saved per column in `tasks.section_position`. Cards are sorted by it; cards without a position (new tasks, or tasks moved with a plain `PATCH`) come after, in the page's order.
- **Drag a column header** onto another column to put it in that column's place (dropping on Unsectioned makes it the first column). The column menu's move left/right still works.
- The board follows the page's status filter and search.
- **Permissions:** anyone who can read the project sees its columns; changing columns or moving cards needs read-write access. Read-only viewers get the board without the add column button, the column menus, renaming or dragging. The project page knows this from `access_level` (`ro`, `rw` or `admin`) in `GET /api/project/:uid`.
- A task belongs to at most one section of its own project. When a task moves to another project it leaves its old column (unless a column of the new project is chosen in the same request).

**Data and API.** Sections live in `project_sections` (`uid`, `project_id` with cascade delete, `name`, `position`); tasks carry a nullable `section_id` (set to null when the section goes). Task payloads, including the project page's tasks, return `section_uid`.

| Method | Path | Access | Body |
|---|---|---|---|
| `GET` | `/api/project/:uid/sections` | RO | - |
| `POST` | `/api/project/:uid/sections` | RW | `{ name, position? }` (inserted at `position`, end when omitted) |
| `PATCH` | `/api/project/:uid/sections/:sectionUid` | RW | `{ name }` |
| `PUT` | `/api/project/:uid/sections/order` | RW | `{ section_uids: [...] }` (every section once) |
| `DELETE` | `/api/project/:uid/sections/:sectionUid` | RW | - (its tasks become unsectioned) |
| `PUT` | `/api/project/:uid/sections/:sectionUid/order` | RW | `{ task_uids: [...] }` (card order of the column) |
| `PUT` | `/api/project/:uid/unsectioned/order` | RW | `{ task_uids: [...] }` (card order of Unsectioned) |

The two `order` calls take the column's cards in order: each listed task gets `section_position` 0, 1, 2... and moves into that column if it was elsewhere, so one call both moves and places a card. Every uid must be a task of the project, listed once (400 otherwise). Cards of the column that are not listed (for example hidden by a filter) keep their position.

Move a task with `PATCH /api/task/:uid` and `{ "section_uid": "<uid>" }`, or `null` for Unsectioned; a section of another project is refused with 400. A task that changes column this way loses its `section_position` and goes to the end of the column.

**Android.** The project page (`ProjectTasksPane`) has a **Liste / Tableau** switch remembered per project (`LayoutStore`). **Tableau** (`ProjectBoardView`) renders horizontally scrolling columns (~85% of screen width on phone, **Sans section** first then sections by `position`) and a **+ Section** card at the end. Column headers expose **Renommer** and **Supprimer** (with confirmation; tasks return to **Sans section**). Cards reuse `TaskRow`, support long-press drag-and-drop between columns or positions (with edge auto-scroll), and offer **Déplacer vers…** in the card menu as an accessible non-drag alternative. Sections (`project_section`) and task placement (`section_uid`, `section_position`) sync offline through `/api/v1/sync`.

For every project at once over a quarter, with summary bars and goals, see the [Roadmap](31-roadmap.md).

## Tasks and Notes in Projects

### Adding Tasks to Projects

**Ways to assign task to project:**
1. Select project in task detail modal
2. Use `+ProjectName` syntax in Inbox
3. Create task directly from project page
4. Bulk assign existing orphaned tasks

**Task inheritance:**
- Tasks inherit nothing from parent project
- Task status is independent of project status
- Task due date is independent of project due date
- Task priority is independent of project priority

**Task visibility:**
- All project tasks shown on project detail page
- Can filter by status (not_started, in_progress, done)
- Can toggle "Show completed" per project
- Parent tasks only (subtasks nested under parents)

### Adding Notes to Projects

**Ways to assign note to project:**
1. Select project in note modal
2. Use `+ProjectName` syntax in Inbox when converting to note
3. Create note directly from project page

**Note display:**
- Notes shown in separate "Notes" section on project page
- Sorted by most recent first
- Can be tagged independently

### Project Attachments

The project page has an **Attachments** tab next to Tasks and Notes. It holds files that belong to the project itself rather than to one task: briefs, plans, photos. It works like a task's attachments: click to upload, preview images and PDFs, download, delete. Anyone the project is shared with can see and download them; people with edit access can add and delete them. Up to 20 files per project, each under the server's upload limit. Files added in the Add box with **Project** chosen, or on an Inbox item that becomes a project, land here. Deleting the project deletes its files.

On Android, the project page includes an online-only **Pièces jointes** section (`/api/v1/project/:uid/attachments`, hidden when the `attachments` feature flag is off) with system picker upload, cached download + `ACTION_VIEW` via `FileProvider`, and long-press delete.

### Orphaned Tasks/Notes

**What are orphaned items:**
- Tasks or notes with no project assigned (`project_id = null`)
- Created without project, or project was deleted

**How to find:**
- Tasks page: Filter by "No Project"
- Can bulk-assign to projects later

**Not a problem:**
- Orphaned items are perfectly valid
- Projects are optional organizational containers

---

## Project Sharing and Collaboration

### Share Levels

1. **Read-Only (`ro`)**
   - View project, tasks, and notes
   - Cannot edit or add content
   - Cannot share with others

2. **Read-Write (`rw`)**
   - View project, tasks, and notes
   - Edit existing content
   - Add new tasks and notes
   - Cannot delete project
   - Cannot change sharing settings

3. **Owner (implicit)**
   - Full control
   - Can delete project
   - Can change sharing settings
   - Can change project status

### Sharing a Project

**How to share:**
1. Open project detail page
2. Open the **⋯** menu and choose **Share**
3. Choose **User** and enter their email, or choose **Group** (the toggle appears once the instance has a group, see [User Groups](18-user-groups.md))
4. Select access level (read-only or read-write)
5. The recipient gets a `share_invitation` notification

**Invitations:**
- Sharing creates a pending invitation; the project stays invisible to the recipient until they accept
- Declining removes the invitation; the owner can invite again later
- The share dialog answers the same way whether or not the email belongs to an account, so it cannot be used to find out who has signed up
- Sharing with a group invites every member separately (see [User Groups](18-user-groups.md))

**Requirements:**
- Access only takes effect for someone with a Cadence account who accepts
- Cannot share with yourself

### Access Inheritance

**When you share a project:**
- Shared user gets access to ALL tasks in project
- Shared user gets access to ALL notes in project
- Access level applies to entire project tree

**Example:**
- You share "Website Redesign" project with Alice (read-write)
- Alice can now view/edit:
  - The project itself
  - All tasks in the project
  - All notes in the project
  - All subtasks of tasks in the project

### Projects in a Shared Area

A project kept in a shared area (or linked to a shared goal) is shared with everyone that area or goal is shared with. Two things change that:

- **Moving the project out** of the area or goal takes that access back. Shares made on the project itself, directly or with a group, stay.
- **Restricting the project** (`visibility: 'restricted'`) takes the area and goal access back and keeps the project out of them from then on. Only its owner, the owner of its area and people the project itself is shared with see it. The project owner or the area owner can restrict a project, or open it back up (`visibility: 'area'`, the default), which shares it with the area again.

### Shared Projects Behavior

**For shared users:**
- Shared projects appear in their Projects list
- Can filter projects by ownership vs shared
- Shared indicator shown on project card
- Can file the project under one of their own areas: the placement is stored per user (`user_project_areas`) and does not move the project for the owner or anyone else
- Cannot delete project (only owner can)
- Tasks in the project show up in their Today, Upcoming and plan suggestions only when they own them or the task is assigned to them; the rest stay on the project page (see [Today Page Sections](02-today-page-sections.md))

**For the project owner:**
- Tasks and notes other people add to the project show up in the owner's lists (All tasks, Notes, search, area lists, exports, CalDAV and MCP), as well as on the project page
- Today, Upcoming and plan suggestions show only tasks assigned to the owner, or that the owner created and has not assigned to another member

**Notifications:**
- Project owner sees share count badge
- Shared users see owner's name
- Activity on shared project can trigger notifications

---

## Project Templates

A template is a project row with `is_template = true`. Templates live on the **Templates** page, not in the Projects list.

- **Save as template**: from a project (`POST /api/project/:uid/save-as-template`). Tasks are copied with their status reset, and tags are copied.
- **Create from template**: clone a template into a new project (`POST /api/template/:uid/clone`). The default name is "<template> (Copy)" and task statuses are reset unless the caller passes `resetStatus: false`.
- **Manage**: `GET /api/templates`, `POST /api/template`, `GET`/`PATCH`/`DELETE /api/template/:uid`.
- **Marketplace**: when `MARKETPLACE_URL` (and optionally `MARKETPLACE_API_KEY`) is set, the Templates page also lists shared templates from that marketplace, which can be previewed and installed (`GET /api/marketplace/templates`, `POST /api/marketplace/templates/:uid/install`). Without it the marketplace list is empty.

---

## Due Dates and Notifications

### Setting Due Dates

**Project due date:**
- Optional field
- Date + time picker
- Represents project deadline

**Independent from task due dates:**
- Project due date doesn't affect task due dates
- Tasks can be due before, during, or after project due date
- No validation or warnings if dates mismatch

### Due Date Notifications

**Automated notifications created when:**
1. **Due Soon**: Project due date within 24 hours
2. **Overdue**: Project due date has passed

**Notification timing:**
- Checked via cron job (runs periodically)
- Notifications sent in-app
- Can also send via Telegram if configured

**Notification rules:**
- Only for projects with status NOT `done` or `cancelled`
- Only if user has notifications enabled for this type
- Won't create duplicate notifications
- Old unread notifications deleted before creating new one
- Dismissed notifications won't be recreated

**Example messages:**
- "Your project 'Website Redesign' is due in 6 hours"
- "Your project 'Q1 Report' was due yesterday"
- "Your project 'Client Onboarding' was due 3 days ago"

---

## Filtering and Viewing Projects

### Projects List Page

**URL:** `/projects`

**Default view:**
- All projects for current user
- Includes owned and shared projects
- Sorted alphabetically by name
- Shows project cards with:
  - Name, description (truncated)
  - Status badge
  - Priority indicator
  - Completion percentage
  - Task count
  - Tags
  - Area name
  - Pinned indicator
  - Shared indicator

### Filter Options

1. **By Status**
   - Query: `?status=in_progress`
   - Values: `planned`, `not_started`, `in_progress`, `waiting`, `done`, `cancelled`
   - Can filter multiple: `?status[]=in_progress&status[]=planned`

2. **By Active State**
   - Query: `?active=true`
   - `true`: Shows planned, in_progress, waiting
   - `false`: Shows not_started, done, cancelled

3. **By Area**
   - Query: `?area=:area-uid`
   - Shows only projects in specified area
   - Use area UID from URL

4. **By Pinned**
   - Query: `?pin_to_sidebar=true`
   - `true`: Only pinned projects
   - `false`: Only unpinned projects

5. **Grouped by Area**
   - Query: `?grouped=true`
   - Groups projects under area names
   - Special "No Area" group for orphaned projects

### Page Controls

- **Cards / list** switch next to search
- **Status** dropdown also has **Shared**: every project you share or that is shared with you, any status
- **Cog** menu: **Show someday projects** (projects tagged #someday, hidden by default), saved per user in `ui_settings.project.list.showSomeday`

**Example URLs:**
- `/projects?status=in_progress` - Active projects
- `/projects?active=true` - All active projects
- `/projects?pin_to_sidebar=true` - Pinned projects only
- `/projects?area=abc123&grouped=true` - Projects in specific area, grouped

---

## Sidebar Pinning

### What is Pinning?

**Pin to Sidebar** is a quick-access feature that:
- Shows project in left sidebar navigation
- Provides one-click access to frequently used projects
- Appears under "Pinned Projects" section

### How to Pin

**Ways to pin:**
1. Click pin icon on project card
2. Toggle "Pin to sidebar" in project modal
3. Update via project detail page

**Pin behavior:**
- Pinned projects shown above unpinned ones in sidebar
- Sorted alphabetically within pinned section
- Can pin unlimited projects (but UI gets crowded)

### When to Pin

**Good candidates for pinning:**
- Currently active projects you access daily
- Projects in "in_progress" status
- Projects with frequent task additions
- Projects you're actively collaborating on

**Not recommended:**
- Completed or cancelled projects
- Future/planned projects not yet active
- Projects you rarely access

---

## Project Insights and Metrics

### Task Status Metrics

Displayed on project cards and detail page:

**Total tasks**: Count of all parent tasks (excluding subtasks)
**Completion percentage**: Visual progress bar (on the project page, shown once a task is done or when start and due dates are both set)
**Breakdown by status**:
- Done (green)
- In progress (blue)
- Not started (gray)

### Stalled Projects

**What is a stalled project?**
- Status is `planned` or `in_progress`
- Has zero active tasks (all tasks are done, or no tasks exist)

**Why it matters:**
- Indicates project needs attention
- Either needs new tasks, or should change status to "done"
- Surfaced in Productivity Assistant feature

**How to fix:**
1. Add new tasks to move project forward
2. Change status to "done" if actually complete
3. Change status to "waiting" or "cancelled" if appropriate

### Productivity Assistant

**Location:** Today page (if enabled in settings)

**Insights about projects:**
- **Stalled Projects**: Lists projects that need tasks/actions
- **Projects Near Deadline**: Due soon or overdue
- **Vague Projects**: Projects with vague task descriptions

---

## Common Workflows

### Workflow 1: Start a New Project

**Scenario:** Beginning a new initiative

1. Navigate to `/projects`
2. Click "New Project" button
3. Fill in details:
   - Name: "Website Redesign"
   - Description: "Redesign company website for Q1 launch"
   - Area: Work
   - Status: Planned
   - Priority: High
   - Tags: #q1, #design
4. Save project
5. Add first task: "Research design trends"
6. Change status to "In Progress" when ready to begin

### Workflow 2: Track Project Progress

**Scenario:** Monitoring ongoing project

1. Open project detail page
2. Review completion percentage (e.g., 60%)
3. Check task breakdown:
   - 6 done
   - 2 in progress
   - 2 not started
4. Complete some tasks
5. Completion percentage updates automatically
6. When all tasks done, mark project status as "Done"

### Workflow 3: Share Project with Collaborator

**Scenario:** Working with team member

1. Open project "Client Onboarding"
2. Choose **Share** in the **⋯** menu
3. Enter collaborator email: alice@example.com
4. Select "Read-Write" access
5. Save
6. Alice receives notification
7. Alice can now:
   - View all project tasks
   - Add new tasks
   - Complete tasks
   - Add notes
8. Both see real-time updates

### Workflow 4: Organize with Areas

**Scenario:** High-level life organization

1. Create Areas:
   - Work
   - Personal
   - Health
2. Assign projects to areas:
   - "Q1 Marketing" → Work
   - "Home Renovation" → Personal
   - "Exercise Routine" → Health
3. View projects grouped by area
4. Get high-level view of balance across life domains

### Workflow 5: Clean Up Completed Projects

**Scenario:** End of quarter cleanup

1. Navigate to `/projects?status=in_progress`
2. Review each project:
   - If all tasks done → Change status to "Done"
   - If abandoned → Change status to "Cancelled"
   - If stalled → Add new tasks or change status
3. Move completed projects out of active view
4. Focus on truly active projects

---

## Project Display Rules

### Project Cards (List View)

**Information shown:**
- Project name (bold, clickable)
- Description (first 100 chars, truncated with "...")
- Status badge (color-coded)
- Priority dot (if set)
- Completion percentage bar
- Task count: "X of Y tasks done"
- Area name (if assigned)
- Tags (up to 3 shown, "+N more" if exceeded)
- Last updated timestamp
- Pin indicator (star icon)
- Share indicator (user icon + count)

**Color coding:**
- **Planned**: Purple badge
- **Not Started**: Gray badge
- **In Progress**: Blue badge
- **Waiting**: Yellow badge
- **Done**: Green badge
- **Cancelled**: Red badge

### Project Detail Page

**Sections:**
1. **Banner Image** (if set) - full-width header
2. **Project Header**
   - Name (editable inline)
   - Status dropdown
   - Priority selector
   - Pin and Share in the **⋯** menu
3. **Project info** (side panel): only the filled fields (area, goal, priority, start, due, tags, colour); **Add a detail** reveals the empty ones. The Notes and Attachments panels show no empty-state sentence, and the collapsed **Completed (N)** section of a list is hidden while N is 0.
4. **Metadata Row**
   - Area (linked)
   - Due date (if set)
   - Tags (editable)
4. **Description** (expandable text area)
5. **Progress Section**
   - Completion percentage bar
   - Task breakdown (done/in progress/not started)
6. **Tasks Section**
   - Task list (sorted per project preference)
   - "Add Task" button
   - Show/hide completed toggle
7. **Notes Section**
   - Note cards (most recent first)
   - "Add Note" button
8. **Insights Panel**
   - Stalled warning
   - Due date alerts

---

## Special Features

### 1. Banner Images

**Purpose:**
- Visual identity for projects
- Makes projects more recognizable
- Improves aesthetic appeal

**How to set:**
1. Click "Edit Banner" on project detail page
2. Upload image file (JPG, PNG)
3. Image stored in `/api/uploads/projects/`
4. Can replace or remove later

**Recommended:**
- Use relevant imagery (website screenshot for web project, house for renovation)
- High resolution (1200x400 or larger)
- Landscape orientation

### 2. Task Sorting Preferences

**Per-project sorting:**
- Each project can have its own task sort order
- Doesn't affect other projects
- Persisted across sessions

**Sort options:**
- Created date (newest/oldest first)
- Due date (soonest/latest first)
- Priority (highest/lowest first)
- Status (by progress)
- Name (A-Z, Z-A)

**Use cases:**
- Sprint project: Sort by priority
- Research project: Sort by created date
- Deadline-driven project: Sort by due date

### 3. Keyboard Shortcuts

**On project page:**
- `n`: Create new task
- `Shift+N`: Create new note
- `e`: Edit project details
- `p`: Pin/unpin project
- `/`: Focus search

**Global shortcuts:**
- `g` then `p`: Go to Projects page

---

## Troubleshooting

### "My tasks disappeared when I deleted the project"

**What happened:**
- Tasks are not deleted, they're orphaned
- They still exist in your database

**How to find:**
1. Go to Tasks page
2. Filter by "No Project"
3. You'll see all orphaned tasks
4. Re-assign to a different project if needed

### "Project shows 0% complete but I have completed tasks"

**Possible causes:**
1. All completed items are subtasks (only parent tasks count)
2. Completed items were soft-deleted
3. Tasks belong to different project

**How to check:**
1. Open project detail page
2. Check task list - are completed tasks visible?
3. Toggle "Show completed tasks" if hidden
4. Verify tasks actually belong to this project

### "Shared project not appearing for collaborator"

**Checklist:**
1. Did you use exact email address?
2. Does user have Cadence account with that email?
3. Check share count - is it > 0?
4. Have them refresh their projects list
5. Check notifications - did they receive share notification?

### "Project marked as stalled but it has tasks"

**Why it's stalled:**
- All tasks are marked "done"
- Or all tasks are subtasks (parent tasks are all done)

**How to fix:**
1. Add new tasks for next phase of work
2. Or change project status to "done" if actually complete
3. Or change status to "waiting" if blocked

### "Can't delete a project"

**Possible reasons:**
1. You're not the owner (only owner can delete)
2. Permission issue (check if you have `rw` or just `ro`)

**Alternative:**
- If you can't delete, change status to "cancelled"
- Unpin from sidebar
- Filter it out of active views

---

## Related Documentation

- [Goals System](12-goals-system.md) - Goals that projects link to; `goal_id` and `is_maintenance` fields
- [Areas](07-areas.md) - Top-level organizational categories and project grouping
- [Recurring Tasks Behavior](01-recurring-tasks-behavior.md) - How recurring tasks work within projects
- [Today Page Sections](02-today-page-sections.md) - How project tasks appear on Today page
- [Inbox Page](04-inbox-page.md) - How to create projects from inbox
- [Architecture Overview](architecture.md) - Technical architecture
- [Backend Patterns](backend-patterns.md) - Module structure
- [Database & Migrations](database.md) - Data model details

**Technical Implementation Files:**
- Project model: `/backend/models/project.js`
- Area model: `/backend/models/area.js`
- Projects service: `/backend/modules/projects/service.js`
- Projects controller: `/backend/modules/projects/controller.js`
- Projects repository: `/backend/modules/projects/repository.js`
- Due project service: `/backend/modules/projects/dueProjectService.js`
- Permissions service: `/backend/services/permissionsService.js`
- Frontend components: `/frontend/components/Project/`
- Project detail page: `/frontend/components/Project/ProjectDetails.tsx`
- Project item card: `/frontend/components/Project/ProjectItem.tsx`
- Project modal: `/frontend/components/Project/ProjectModal.tsx`
- Share modal: `/frontend/components/Project/ProjectShareModal.tsx`

---

**Document Version:** 1.1.0
**Last Updated:** 2026-09-22
**Audience:** Developers, AI assistants, and end users