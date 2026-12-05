import React, {
    useContext,
    useState,
    useEffect,
    useCallback,
    useMemo,
    useRef,
} from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
    ExclamationTriangleIcon,
    BoltIcon,
    ArrowPathIcon,
    ClockIcon,
    ScaleIcon,
    ArrowRightCircleIcon,
    SparklesIcon,
} from '@heroicons/react/24/outline';
import { Task } from '../../../entities/Task';
import { Project } from '../../../entities/Project';
import { useToast } from '../../Shared/ToastContext';
import ConfirmDialog from '../../Shared/ConfirmDialog';
import { deferDelete } from '../../../utils/deferredDelete';
import { isTaskCompleted, isTaskDone } from '../../../constants/taskStatus';
import {
    toggleTaskCompletion,
    updateTask,
    fetchSubtasks,
    deleteTask,
    createTask,
    fetchTaskByUid,
    TASK_RELATIONS_CHANGED_EVENT,
    TaskRelationsChangedDetail,
} from '../../../utils/tasksService';
import { isTodoMdReadOnlyError, isTodoMdTask } from '../../../utils/todoMd';
import {
    deleteTaskWithScope,
    isRecurringScopeCancelled,
    isRecurringTask,
    saveTaskEdit,
} from '../../../utils/recurringScope';
import { isTaskOverdueInTodayPlan } from '../../../utils/dateUtils';
import { getApiPath } from '../../../config/paths';
import TaskRowCollapsed from './TaskRowCollapsed';
import TaskRowExpanded from './TaskRowExpanded';
import TaskContextMenu from '../menu/TaskContextMenu';
import {
    useTaskSelection,
    visibleTaskRowUids,
} from '../../../store/taskSelectionStore';
import { useReviewMenuEntries } from '../menu/useReviewMenuEntries';
import { useTaskRowExpansion } from './TaskRowExpansionContext';
import { useTaskRowSave } from './useTaskRowSave';
import {
    TASK_UPDATED_EVENT,
    useTaskPane,
} from '../../../contexts/TaskPaneContext';
import { useIsMinimal } from '../../../hooks/useUiDensity';
import {
    NativeTaskDragContext,
    nativeDragSourceProps,
} from '../../Sidebar/sidebarDrop';
import {
    openTaskPanel,
    TASK_PANEL_SAVED_EVENT,
    TaskPanelSavedDetail,
} from '../../../store/taskPanelStore';

const getPriorityBorderClassName = (
    priority?: Task['priority'] | number
): string => {
    let p = priority;
    if (typeof p === 'number') {
        p = (['low', 'medium', 'high'] as const)[p] || undefined;
    }
    switch (p) {
        case 'high':
            return 'border-l-[3px] border-l-red-500';
        case 'medium':
            return 'border-l-[3px] border-l-yellow-400';
        case 'low':
            return 'border-l-[3px] border-l-blue-400';
        default:
            return 'border-l-[3px] border-l-transparent';
    }
};

export interface TaskRowProps {
    task: Task;
    onTaskUpdate: (task: Task) => Promise<void>;
    onTaskCompletionToggle?: (task: Task) => void;
    onTaskDelete: (taskUid: string) => void;
    projects: Project[];
    hideProjectName?: boolean;
    // Set on an area's own page, where every row is in that area.
    hideAreaName?: boolean;
    onToggleToday?: (taskId: number, task?: Task) => Promise<void>;
    isUpcomingView?: boolean;
    showCompletedTasks?: boolean;
    isInCompletedSection?: boolean;
    hideStatusControl?: boolean;
    isKanbanView?: boolean;
    showSuggestionChips?: boolean;
    compact?: boolean;
    // Opt out of inline quick-edit: clicking the row opens the full page.
    disableExpand?: boolean;
    // For pages whose onTaskUpdate only updates local state: the row saves a
    // status picked from its status menu itself.
    saveStatusChanges?: boolean;
}

const TaskRow: React.FC<TaskRowProps> = ({
    task,
    onTaskUpdate,
    onTaskCompletionToggle,
    onTaskDelete,
    projects,
    hideProjectName = false,
    hideAreaName = false,
    isUpcomingView = false,
    showCompletedTasks = false,
    isInCompletedSection = false,
    hideStatusControl = false,
    compact = false,
    showSuggestionChips = false,
    disableExpand = false,
    saveStatusChanges = false,
}) => {
    const navigate = useNavigate();
    const location = useLocation();
    const { t } = useTranslation();
    const { showErrorToast, showUndoToast } = useToast();

    const [projectList, setProjectList] = useState<Project[]>(projects);
    const [isDeleted, setIsDeleted] = useState(false);
    const [isBlockedConfirmOpen, setIsBlockedConfirmOpen] = useState(false);
    const [isAnimatingOut, setIsAnimatingOut] = useState(false);
    const [isStatusMenuOpen, setIsStatusMenuOpen] = useState(false);
    const [contextMenuAt, setContextMenuAt] = useState<{
        x: number;
        y: number;
    } | null>(null);

    const [subtasks, setSubtasks] = useState<Task[]>(task.subtasks || []);
    const [loadingSubtasks, setLoadingSubtasks] = useState(false);
    const [showSubtasks, setShowSubtasks] = useState(false);
    // Lifted above TaskRowExpanded (which unmounts on collapse) so the count
    // survives an expand/collapse cycle instead of resetting to the possibly
    // stale task.comments_count every time the panel remounts.
    const [commentCount, setCommentCount] = useState(task.comments_count ?? 0);

    // Blocked flags refetched after a relation change, or after a subtask
    // status change that may have resolved a blocker. Cleared whenever the
    // parent passes fresh server data.
    const [blockedOverride, setBlockedOverride] = useState<Pick<
        Task,
        'is_blocked' | 'blocked_by_count'
    > | null>(null);
    useEffect(() => {
        setBlockedOverride(null);
    }, [task.uid, task.is_blocked, task.blocked_by_count]);
    const refreshBlockedState = useCallback(async () => {
        if (!task.uid) return null;
        try {
            const fresh = await fetchTaskByUid(task.uid);
            if (!fresh) return null;
            const next = {
                is_blocked: !!fresh.is_blocked,
                blocked_by_count: fresh.blocked_by_count || 0,
            };
            setBlockedOverride(next);
            return next;
        } catch (error) {
            console.error('Error refreshing blocked state:', error);
            return null;
        }
    }, [task.uid]);
    useEffect(() => {
        const uid = task.uid;
        if (!uid) return;
        const onRelationsChanged = async (event: Event) => {
            const { taskUids } =
                (event as CustomEvent<TaskRelationsChangedDetail>).detail || {};
            if (!taskUids?.includes(uid)) return;
            await refreshBlockedState();
        };
        window.addEventListener(
            TASK_RELATIONS_CHANGED_EVENT,
            onRelationsChanged
        );
        return () =>
            window.removeEventListener(
                TASK_RELATIONS_CHANGED_EVENT,
                onRelationsChanged
            );
    }, [task.uid, refreshBlockedState]);
    // Saves from the task side panel land here, so the row shows them even
    // when the page keeps its own copy of the list.
    const [panelSaved, setPanelSaved] = useState<Task | null>(null);
    useEffect(() => {
        setPanelSaved(null);
    }, [task]);
    useEffect(() => {
        const uid = task.uid;
        if (!uid || task.is_virtual_occurrence) return;
        const onPanelSaved = (event: Event) => {
            const saved = (event as CustomEvent<TaskPanelSavedDetail>).detail
                ?.task;
            if (saved?.uid === uid) setPanelSaved(saved);
        };
        window.addEventListener(TASK_PANEL_SAVED_EVENT, onPanelSaved);
        return () =>
            window.removeEventListener(TASK_PANEL_SAVED_EVENT, onPanelSaved);
    }, [task.uid, task.is_virtual_occurrence]);
    const displayTask = useMemo(
        () => ({
            ...task,
            ...(panelSaved || {}),
            ...(blockedOverride || {}),
        }),
        [task, panelSaved, blockedOverride]
    );

    // A task mirrored from a TODO.md file keeps its name, note and project in
    // the file: its title, note and delete are not offered (see below).
    const fileBacked = isTodoMdTask(task);
    const canExpand = !disableExpand && !task.habit_mode && !!task.uid;
    const isMinimal = useIsMinimal();
    const {
        openTask: openPane,
        closeTask: closePane,
        openTaskUid,
    } = useTaskPane();
    const isPaneOpen = isMinimal && !!task.uid && openTaskUid === task.uid;
    // Virtual occurrences of a recurring task share the parent's uid, so
    // expansion is keyed by the per-occurrence id when there is one.
    const { isExpanded, toggle, collapse } = useTaskRowExpansion(
        task.virtual_id ?? task.uid,
        { disabled: !canExpand }
    );
    const setters = useTaskRowSave(task, onTaskUpdate);
    const rowRootRef = useRef<HTMLDivElement>(null);

    // Keep the quick-edit panel mounted through its collapse animation.
    const [panelMounted, setPanelMounted] = useState(isExpanded);
    useEffect(() => {
        if (isExpanded) setPanelMounted(true);
    }, [isExpanded]);
    const handlePanelExited = useCallback(() => setPanelMounted(false), []);

    // Collapse the quick-edit form on Escape or a click outside the row.
    // Clicks inside portalled overlays (calendars, dropdown menus) render
    // outside #root, so they are ignored here.
    useEffect(() => {
        if (!isExpanded) return;
        const appRoot = document.getElementById('root');
        const onPointerDown = (e: MouseEvent) => {
            const target = e.target as Node;
            if (appRoot && !appRoot.contains(target)) return;
            if (rowRootRef.current && !rowRootRef.current.contains(target)) {
                collapse();
            }
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') collapse();
        };
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [isExpanded, collapse]);

    useEffect(() => setProjectList(projects), [projects]);
    useEffect(() => {
        setSubtasks(task.subtasks || []);
    }, [task.id, task.subtasks]);
    useEffect(() => {
        setCommentCount(task.comments_count ?? 0);
    }, [task.id, task.comments_count]);
    useEffect(() => {
        setShowSubtasks(false);
    }, [task.id]);

    const fromState = {
        state: { from: location.pathname + location.search },
    };
    // A task created by a CalDAV client keeps the uid that client chose,
    // which may hold characters the router cannot take unencoded.
    const encodedUid = encodeURIComponent(task.uid);
    // Tasks open in the side panel; habits keep their own page.
    const openTask = () => {
        if (!task.uid) return;
        if (task.habit_mode) {
            navigate(`/habit/${encodedUid}`, fromState);
        } else {
            openTaskPanel(task.uid);
        }
    };

    const loadSubtasks = useCallback(async () => {
        if (!task.uid) return;
        setLoadingSubtasks(true);
        try {
            setSubtasks(await fetchSubtasks(task.uid));
        } catch (error) {
            console.error('Failed to load subtasks:', error);
            setSubtasks([]);
        } finally {
            setLoadingSubtasks(false);
        }
    }, [task.uid]);

    // Ctrl/Cmd click picks the row, Shift click a range: the selection bar
    // then acts on all of them. A plain click clears a selection.
    const handleActivate = (e?: React.MouseEvent | React.KeyboardEvent) => {
        if (
            task.uid &&
            e &&
            'button' in e &&
            (e.metaKey || e.ctrlKey || e.shiftKey)
        ) {
            e.preventDefault();
            const selection = useTaskSelection.getState();
            if (e.shiftKey) {
                selection.selectRange(task.uid, visibleTaskRowUids());
            } else {
                selection.toggle(task.uid);
            }
            return;
        }
        if (useTaskSelection.getState().uids.length > 0) {
            useTaskSelection.getState().clear();
        }
        if (canExpand) {
            // Minimal rows open the task in the floating sheet; a second
            // click on the same row closes it.
            if (isMinimal) {
                if (isPaneOpen) closePane();
                else openPane(task.uid);
                return;
            }
            toggle();
            return;
        }
        openTask();
    };

    const handleSubtasksToggle = async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!showSubtasks) {
            if (subtasks.length === 0) await loadSubtasks();
            setShowSubtasks(true);
        } else {
            setShowSubtasks(false);
        }
    };

    const handleAddSubtask = useCallback(
        async (name: string) => {
            if (!task.id || !task.uid) return;
            try {
                await createTask({
                    name,
                    status: 'not_started',
                    completed_at: null,
                    parent_task_id: task.id,
                } as Task);
                const fresh = await fetchSubtasks(task.uid);
                setSubtasks(fresh);
                setShowSubtasks(true);
                await onTaskUpdate({ ...task, subtasks: fresh });
            } catch (error) {
                console.error('Failed to add subtask:', error);
                showErrorToast(
                    t('task.subtasksUpdateError', 'Failed to add subtask')
                );
            }
        },
        [task, onTaskUpdate, showErrorToast, t]
    );

    const openContextMenu = useCallback(
        (at: { x: number; y: number }) => setContextMenuAt(at),
        []
    );
    const closeContextMenu = useCallback(() => setContextMenuAt(null), []);
    const isSelected = useTaskSelection(
        (state) => !!task.uid && state.uids.includes(task.uid)
    );
    // Like the detail pane, announce a saved decision so lists that merge
    // it from the event stay in step.
    const reviewEntries = useReviewMenuEntries(displayTask, async (saved) => {
        window.dispatchEvent(
            new CustomEvent<Task>(TASK_UPDATED_EVENT, { detail: saved })
        );
        await onTaskUpdate(saved);
    });

    // The row hides at once and the delete waits for the undo window. A
    // recurring task's scope prompt is its confirmation, so it deletes now.
    const deleteWithUndo = () => {
        if (!task.uid) return;
        const uid = task.uid;
        setIsDeleted(true);
        const undo = deferDelete(
            `task:${uid}`,
            (options) =>
                options.keepalive
                    ? deleteTask(uid, options)
                    : onTaskDelete(uid),
            (error) => {
                console.error('Task delete failed:', error);
                setIsDeleted(false);
                showErrorToast(
                    t('errors.permissionDenied', 'Permission denied')
                );
            }
        );
        showUndoToast(
            t('tasks.deletedToast', '"{{name}}" deleted', { name: task.name }),
            () => {
                if (undo()) setIsDeleted(false);
            }
        );
    };

    const askToDelete = () => {
        if (task.uid && task.due_date && isRecurringTask(task)) {
            void handleDelete();
        } else {
            deleteWithUndo();
        }
    };

    const handleDeleteClick = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        askToDelete();
    };

    const handleDelete = async () => {
        if (!task.uid) return;
        const uid = task.uid;
        try {
            const kept = await deleteTaskWithScope(task, async () => {
                await onTaskDelete(uid);
            });
            if (kept) await onTaskUpdate({ ...task, ...kept });
        } catch (error) {
            if (isRecurringScopeCancelled(error)) return;
            console.error('Task delete failed:', error);
            showErrorToast(t('errors.permissionDenied', 'Permission denied'));
        }
    };

    const handleStatusUpdate = async (updated: Task) => {
        if (!saveStatusChanges || !task.uid) return onTaskUpdate(updated);
        try {
            const response = await saveTaskEdit(task, {
                status: updated.status,
            });
            const merged: Task = {
                ...task,
                ...response,
                subtasks: response.subtasks || task.subtasks || [],
            };
            // A recurring task comes back reopened for its next date, so a
            // pick of Done goes through the page's completion handling.
            if (onTaskCompletionToggle && isTaskDone(updated.status)) {
                onTaskCompletionToggle(merged);
            } else {
                await onTaskUpdate(merged);
            }
        } catch (error) {
            if (isRecurringScopeCancelled(error)) return;
            console.error('Task status update failed:', error);
            showErrorToast(
                isTodoMdReadOnlyError(error)
                    ? t(
                          'todoMd.readOnly',
                          'This comes from a TODO.md file. Edit the file instead.'
                      )
                    : t('task.statusUpdateError', 'Failed to update status')
            );
        }
    };

    // Completing a blocked task is allowed, but asked about first.
    // The list snapshot can still say blocked after the blockers were
    // finished in this session, so confirm against the live count (#2083).
    const handleToggleCompletion = async () => {
        if (!task.id) return;
        if (displayTask.is_blocked && !isTaskCompleted(task.status)) {
            const fresh = await refreshBlockedState();
            const stillBlocked = fresh
                ? fresh.is_blocked
                : !!displayTask.is_blocked;
            if (stillBlocked) {
                setIsBlockedConfirmOpen(true);
                return;
            }
        }
        await performToggleCompletion();
    };

    const performToggleCompletion = async () => {
        try {
            const isCompletingTask =
                task.status !== 'done' &&
                task.status !== 2 &&
                task.status !== 'archived' &&
                task.status !== 3;
            const previousStatus = task.status;

            if (isCompletingTask && isUpcomingView && !showCompletedTasks) {
                setIsAnimatingOut(true);
                await new Promise((resolve) => setTimeout(resolve, 300));
            }

            const response = await toggleTaskCompletion(task.uid!, task);

            if (isCompletingTask) {
                showUndoToast(
                    t('today.completed', '“{{name}}” done', {
                        name: task.name,
                    }),
                    async () => {
                        try {
                            // eslint-disable-next-line @typescript-eslint/no-unused-vars
                            const { subtasks: _s, ...taskWithoutSubtasks } =
                                task;
                            const reverted = await updateTask(task.uid!, {
                                ...taskWithoutSubtasks,
                                status: previousStatus,
                                completed_at: null,
                            });
                            if (onTaskCompletionToggle) {
                                onTaskCompletionToggle(reverted);
                            } else {
                                await onTaskUpdate({
                                    ...taskWithoutSubtasks,
                                    ...reverted,
                                });
                            }
                        } catch {
                            showErrorToast('Failed to undo task completion.');
                        }
                    }
                );
            }

            if (onTaskCompletionToggle) {
                onTaskCompletionToggle(response);
            } else {
                await onTaskUpdate({
                    ...task,
                    ...response,
                    subtasks: response.subtasks || task.subtasks || [],
                });
            }

            if (response.parent_child_logic_executed) {
                setTimeout(async () => {
                    try {
                        const res = await fetch(getApiPath(`task/${task.uid}`));
                        if (res.ok) await onTaskUpdate(await res.json());
                    } catch (error) {
                        console.error(
                            'Error refetching task after parent-child logic:',
                            error
                        );
                        window.location.reload();
                    }
                }, 200);
            }
        } catch (error) {
            console.error('Error toggling task completion:', error);
            setIsAnimatingOut(false);
            if (isTodoMdReadOnlyError(error)) {
                showErrorToast(
                    t(
                        'todoMd.readOnly',
                        'This comes from a TODO.md file. Edit the file instead.'
                    )
                );
            }
        }
    };

    let project =
        task.Project || projectList.find((p) => p.id === task.project_id);
    if (project && !project.id && task.project_id) {
        project = { ...project, id: task.project_id };
    }

    void isTaskOverdueInTodayPlan;

    const priorityBorderClass =
        isInCompletedSection || isTaskCompleted(task.status)
            ? 'border-l-[3px] border-l-green-500'
            : getPriorityBorderClassName(task.priority);

    const hasInitialSubtasks = !!(task.subtasks && task.subtasks.length > 0);
    const shouldShowSubtasksIcon =
        hasInitialSubtasks || subtasks.length > 0 || loadingSubtasks;

    // In a list without dnd-kit, the collapsed row drags natively onto the
    // sidebar (project, tag, area, Today). An open row keeps its text
    // fields selectable.
    const nativeDragList = useContext(NativeTaskDragContext);
    const dragProps =
        nativeDragList && !isExpanded
            ? nativeDragSourceProps({ kind: 'task', task }, () =>
                  showErrorToast(
                      t('sidebarDrop.failed', 'Could not update this item.')
                  )
              )
            : {};

    if (isDeleted) return null;

    return (
        <div
            ref={rowRootRef}
            {...dragProps}
            data-task-uid={task.uid}
            data-task-row=""
            data-task-expanded={isExpanded || undefined}
            data-selected={isSelected || undefined}
            // Shift click selects a range of rows, not the text between.
            onMouseDown={(e) => {
                if (e.shiftKey) e.preventDefault();
            }}
            className={`relative ${
                isSelected
                    ? 'rounded-xl bg-primary-container/40 ring-1 ring-primary/50 '
                    : ''
            }${
                isStatusMenuOpen || contextMenuAt !== null
                    ? 'z-[10001]'
                    : isExpanded
                      ? 'z-30'
                      : ''
            }`}
        >
            <div
                className={
                    isMinimal
                        ? // As Today's line: no card, no coloured edge (the
                          // check carries a high priority), the open task
                          // on a raised surface.
                          `relative overflow-visible rounded-xl transition-colors duration-150 ${
                              isPaneOpen
                                  ? 'bg-surface-highest'
                                  : 'hover:bg-surface-high/60'
                          } ${
                              isExpanded ? 'ring-1 ring-primary/50' : ''
                          } ${isAnimatingOut ? 'opacity-0' : 'opacity-100'}`
                        : `rounded-lg shadow-sm bg-white dark:bg-gray-900 relative overflow-visible transition-colors duration-200 ease-in-out hover:ring-1 hover:ring-gray-200 dark:hover:ring-gray-700 [.task-sheet_&]:rounded-[10px] [.task-sheet_&]:bg-transparent [.task-sheet_&]:shadow-none [.task-sheet_&]:border-l-0 [.task-sheet_&]:ring-0 [.task-sheet_&]:hover:ring-0 dark:[.task-sheet_&]:bg-transparent ${priorityBorderClass} ${
                              isExpanded
                                  ? 'ring-1 ring-blue-400/70 dark:ring-blue-600/70'
                                  : ''
                          } ${isAnimatingOut ? 'opacity-0' : 'opacity-100'}`
                }
            >
                <TaskRowCollapsed
                    task={displayTask}
                    project={project}
                    hideProjectName={hideProjectName}
                    hideAreaName={hideAreaName}
                    hideStatusControl={hideStatusControl}
                    condenseStatusControl={isUpcomingView}
                    hideDueDate={isUpcomingView}
                    compact={compact}
                    onActivate={handleActivate}
                    onToggleCompletion={handleToggleCompletion}
                    onTaskUpdate={handleStatusUpdate}
                    onFieldUpdate={onTaskUpdate}
                    onMenuOpenChange={setIsStatusMenuOpen}
                    hasSubtasks={shouldShowSubtasksIcon}
                    showSubtasks={showSubtasks}
                    onSubtasksToggle={
                        shouldShowSubtasksIcon
                            ? handleSubtasksToggle
                            : undefined
                    }
                    commentCount={commentCount}
                    editable={isExpanded}
                    onSaveTitle={fileBacked ? undefined : setters.setTitle}
                    onEscape={collapse}
                    canDelete={Boolean(task.uid) && !fileBacked}
                    onOpenMenu={task.uid ? openContextMenu : undefined}
                    menuOpen={contextMenuAt !== null}
                    selected={isPaneOpen}
                />

                {panelMounted && (
                    <TaskRowExpanded
                        task={displayTask}
                        projects={projectList}
                        setters={setters}
                        open={isExpanded}
                        onExited={handlePanelExited}
                        onDelete={fileBacked ? undefined : handleDeleteClick}
                        onOpenPanel={() => {
                            collapse();
                            openTask();
                        }}
                        subtasksOpen={showSubtasks}
                        onToggleSubtasks={() => {
                            void handleSubtasksToggle({
                                stopPropagation: () => {},
                            } as React.MouseEvent);
                        }}
                        onAddSubtask={handleAddSubtask}
                        commentCount={commentCount}
                        onCommentCountChange={setCommentCount}
                    />
                )}
            </div>

            {showSuggestionChips &&
                task._suggestionMeta &&
                (() => {
                    const { reason, reasonLabel, reasonColor } =
                        task._suggestionMeta;
                    const iconProps = {
                        className: 'h-3.5 w-3.5 flex-shrink-0',
                    };
                    const icon =
                        reason === 'due' ? (
                            <ExclamationTriangleIcon {...iconProps} />
                        ) : reason === 'goal' ? (
                            <ArrowRightCircleIcon {...iconProps} />
                        ) : reason === 'high' ? (
                            <BoltIcon {...iconProps} />
                        ) : reason === 'revive' ? (
                            <ArrowPathIcon {...iconProps} />
                        ) : reason === 'aging_review' ? (
                            <ClockIcon {...iconProps} />
                        ) : reason === 'area_balance' ? (
                            <ScaleIcon {...iconProps} />
                        ) : reason === 'fits_now' ? (
                            <SparklesIcon {...iconProps} />
                        ) : (
                            <ArrowRightCircleIcon {...iconProps} />
                        );
                    return (
                        <div
                            className="flex items-center gap-2 ml-4 px-3 py-1.5 rounded-b-lg text-[12px] select-none"
                            style={{
                                backgroundColor: `${reasonColor}12`,
                                color: `${reasonColor}cc`,
                            }}
                        >
                            {icon}
                            <span className="font-light leading-tight">
                                {reasonLabel}
                            </span>
                        </div>
                    );
                })()}

            {showSubtasks &&
                (subtasks.length > 0 || loadingSubtasks) &&
                !(task.status === 'archived' || task.status === 3) && (
                    <div className="mt-1 ml-4 space-y-1 relative z-0">
                        {loadingSubtasks ? (
                            <div className="text-sm text-gray-600 dark:text-gray-300 px-3 py-2">
                                {t('loading.subtasks', 'Loading subtasks...')}
                            </div>
                        ) : (
                            subtasks.map((subtask) => (
                                <TaskRow
                                    key={subtask.id ?? subtask.uid}
                                    task={subtask}
                                    onTaskUpdate={async (updated) => {
                                        const previous = subtasks.find(
                                            (st) => st.id === updated.id
                                        );
                                        setSubtasks((prev) =>
                                            prev.map((st) =>
                                                st.id === updated.id
                                                    ? updated
                                                    : st
                                            )
                                        );
                                        if (
                                            previous &&
                                            previous.status !== updated.status
                                        ) {
                                            await refreshBlockedState();
                                        }
                                    }}
                                    onTaskDelete={(subtaskUid) => {
                                        deleteTask(subtaskUid)
                                            .then(() =>
                                                setSubtasks((prev) =>
                                                    prev.filter(
                                                        (st) =>
                                                            st.uid !==
                                                            subtaskUid
                                                    )
                                                )
                                            )
                                            .catch((err) =>
                                                console.error(
                                                    'Error deleting subtask:',
                                                    err
                                                )
                                            );
                                    }}
                                    projects={projects}
                                    hideProjectName
                                    // The handler above only updates this
                                    // list, so the row saves its own status.
                                    saveStatusChanges
                                    compact
                                />
                            ))
                        )}
                    </div>
                )}

            {task.uid && contextMenuAt && (
                <TaskContextMenu
                    x={contextMenuAt.x}
                    y={contextMenuAt.y}
                    task={displayTask}
                    extra={reviewEntries}
                    onOpen={() => {
                        if (isMinimal && canExpand) openPane(task.uid);
                        else openTask();
                    }}
                    onToggle={() => void handleToggleCompletion()}
                    onDelete={askToDelete}
                    onSaved={(saved) =>
                        void onTaskUpdate({
                            ...displayTask,
                            ...saved,
                            subtasks:
                                saved.subtasks || displayTask.subtasks || [],
                        }).catch(() => {})
                    }
                    onClose={closeContextMenu}
                />
            )}

            {isBlockedConfirmOpen && (
                <ConfirmDialog
                    title={t(
                        'relations.completeBlockedTitle',
                        'Task is blocked'
                    )}
                    message={t(
                        'relations.completeBlockedMessage',
                        'This task is blocked by {{count}} open task(s). Complete it anyway?',
                        { count: displayTask.blocked_by_count || 1 }
                    )}
                    confirmButtonText={t(
                        'relations.completeAnyway',
                        'Complete anyway'
                    )}
                    onConfirm={() => {
                        setIsBlockedConfirmOpen(false);
                        void performToggleCompletion();
                    }}
                    onCancel={() => setIsBlockedConfirmOpen(false)}
                />
            )}
        </div>
    );
};

export default React.memo(TaskRow);
