import React, {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getCsrfToken } from '../../utils/csrfService';
import {
    MagnifyingGlassIcon,
    CheckIcon,
    SparklesIcon,
    FolderIcon,
    ChevronRightIcon,
} from '@heroicons/react/24/outline';
import EntityIcon from '../Shared/EntityIcon';
import { createUidSlug } from '../../utils/slugUtils';
import { useToast } from '../Shared/ToastContext';
import ProjectAIInsights, {
    ProjectAIInsightsHandle,
} from '../AI/ProjectAIInsights';
import ConfirmDialog from '../Shared/ConfirmDialog';
import NoteSidePanel from '../Note/NoteSidePanel';
import { deleteNote as apiDeleteNote } from '../../utils/notesService';
import { useStore } from '../../store/useStore';
import { Project } from '../../entities/Project';
import { Task } from '../../entities/Task';
import { Note } from '../../entities/Note';
import {
    fetchProjectBySlug,
    updateProject,
    deleteProject,
    fetchProjects,
} from '../../utils/projectsService';
import {
    createTask,
    deleteTask,
    fetchTaskOrder,
    saveTaskOrder,
    toggleTaskCompletion,
    updateTask,
    createTaskRelation,
    deleteTaskRelation,
} from '../../utils/tasksService';
import { getFirstDayOfWeek } from '../../utils/profileService';
import type { TaskLink, TimelineDates } from './Timeline/timelineLayout';
import { mergeUpdatedTaskList } from '../../utils/taskUpdateMerge';
import { rescanTodoMd } from '../../utils/todoMdService';
import { isTodoMdProject } from '../../utils/todoMd';
import {
    useTaskDeletedEvent,
    useTaskUpdatedEvent,
} from '../../hooks/useTaskUpdatedEvent';
import { useIsMinimal } from '../../hooks/useUiDensity';
import { mergeVisibleOrder } from '../Shared/sortableList';
import { sortByTaskOrder } from '../../utils/taskOrder';
import IconSortDropdown from '../Shared/IconSortDropdown';
import LoadingSpinner from '../Shared/LoadingSpinner';
import { getApiPath } from '../../config/paths';
import ProjectHero from './ProjectHero';
import ImportWizard from '../Spreadsheet/ImportWizard';
import { exportTasks } from '../../utils/spreadsheetService';
import { spreadsheetErrorText } from '../Spreadsheet/errorText';
import NewItemButton from '../Shared/NewItemButton';
import { onCaptureSaved, openCapture } from '../../utils/captureUi';
import BannerEditModal from './BannerEditModal';
import ProjectShareModal from './ProjectShareModal';
import ProjectModal from './ProjectModal';
import ProjectTasksSection from './ProjectTasksSection';
import ProjectPages from './ProjectPages';
import { useProjectPages } from './useProjectPages';
import ProjectTimeline from './Timeline/ProjectTimeline';
import ProjectOutline from './ProjectOutline';
import ProjectControlBoard from './Board/ProjectControlBoard';
import { ProjectBoardConfig, defaultBoardConfig } from './Board/boardModel';
import {
    loadRemoteBoardConfig,
    readLocalBoardConfig,
    saveBoardConfig,
} from './Board/boardStorage';
import TaskMonthCalendar from '../Task/TaskMonthCalendar';
import { useViewType } from '../../hooks/useViewType';
import { orderBoardColumn } from '../../utils/projectSectionsService';
import ProjectOverviewRail from './ProjectOverviewRail';
import ProjectAttachmentsWidget from './ProjectAttachmentsWidget';
import { ownerAttachmentsApi } from '../../utils/attachmentsService';
import { leaveShare } from '../../utils/sharesService';
import { useProjectMetrics } from './useProjectMetrics';
import { NextActionContext } from '../../contexts/NextActionContext';
import useCompleteProject from './useCompleteProject';
import ProjectUnavailable, {
    ProjectLoadError,
    projectLoadErrorFrom,
} from './ProjectUnavailable';
import {
    isTaskCompleted,
    matchesTaskStatusFilter,
    TaskStatusFilter,
} from '../../constants/taskStatus';
import { saveProjectAsTemplate } from '../../utils/templatesService';
import { useTaskPane } from '../../contexts/TaskPaneContext';
import Segmented from '../Shared/ui/Segmented';
import PageShell, { PAGE_GUTTER } from '../Shared/ui/PageShell';
import { comparePinnedTasks } from '../../utils/taskPin';
import { watchDataChanges } from '../../utils/liveUpdates';

type ProjectViewTab = 'tasks' | 'outline' | 'timeline' | 'board' | 'calendar';

// Minimal adds Calendar; Dense keeps the tabs it always had, plus Outline.
const projectViewTabs = (isMinimal: boolean): ProjectViewTab[] =>
    isMinimal
        ? ['tasks', 'outline', 'board', 'calendar', 'timeline']
        : ['tasks', 'outline', 'board', 'timeline'];

const ProjectDetails: React.FC = () => {
    const { uidSlug } = useParams<{ uidSlug: string }>();
    const navigate = useNavigate();
    const { t, i18n } = useTranslation();
    const { showSuccessToast, showErrorToast } = useToast();
    const { areasStore, projectsStore, userSettingsStore } = useStore();
    // The AI button only shows once the user turned the assistant on.
    const aiAssistantEnabled = !!userSettingsStore.aiAssistantEnabled;
    const areas = areasStore.areas;
    const templatesEnabled = userSettingsStore.templatesEnabled;
    const [allProjects, setAllProjects] = useState<Project[]>([]);
    const [project, setProject] = useState<Project | null>(null);
    const [tasks, setTasks] = useState<Task[]>([]);
    // Board, Calendar and Timeline open the task in the common floating
    // sheet, like the list; a second click on the open task closes it.
    const {
        openTask: openTaskSheet,
        closeTask: closeTaskSheet,
        openTaskUid,
    } = useTaskPane();
    const openTaskInSheet = (task: Task) => {
        if (!task.uid) return;
        if (openTaskUid === task.uid) closeTaskSheet();
        else openTaskSheet(task.uid);
    };
    const [notes, setNotes] = useState<Note[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<ProjectLoadError | null>(null);
    const [isConfirmDialogOpen, setIsConfirmDialogOpen] = useState(false);
    const [noteToDelete, setNoteToDelete] = useState<Note | null>(null);
    const [isTemplateConfirmOpen, setIsTemplateConfirmOpen] = useState(false);
    const [isLeaveConfirmOpen, setIsLeaveConfirmOpen] = useState(false);
    const [previewNote, setPreviewNote] = useState<Note | null>(null);
    const [view, setView] = useState<ProjectViewTab>(() => {
        try {
            const stored = localStorage.getItem('project_view');
            return stored === 'timeline' ||
                stored === 'board' ||
                stored === 'calendar' ||
                stored === 'outline'
                ? stored
                : 'tasks';
        } catch {
            return 'tasks';
        }
    });
    const isMinimal = useIsMinimal();
    // In Minimal the List / Board / Calendar choice is remembered for this
    // project in ui_settings.viewTypes (Timeline stays a browser choice).
    const projectViewKey = `project:${project?.uid ?? ''}`;
    const {
        viewType: savedProjectView,
        setViewType: saveProjectView,
        loaded: projectViewLoaded,
    } = useViewType(projectViewKey);
    const changeView = (next: ProjectViewTab) => {
        setView(next);
        try {
            localStorage.setItem('project_view', next);
        } catch {
            // The chosen view is only a convenience
        }
        if (isMinimal && next !== 'timeline') {
            saveProjectView(next === 'tasks' ? 'list' : next);
        }
    };
    // "Tasks 4" on the view switch: the open tasks of the project.
    const openTaskCount = tasks.filter(
        (task) => !isTaskCompleted(task.status)
    ).length;
    useEffect(() => {
        if (!isMinimal || !projectViewLoaded) return;
        // `gallery` belongs to the Links and Notes pages, never a project.
        setView(
            savedProjectView === 'list' || savedProjectView === 'gallery'
                ? 'tasks'
                : savedProjectView
        );
    }, [isMinimal, projectViewLoaded, savedProjectView]);
    const [isBannerEditModalOpen, setIsBannerEditModalOpen] = useState(false);
    const attachmentsApi = useMemo(
        () =>
            project?.uid ? ownerAttachmentsApi('project', project.uid) : null,
        [project?.uid]
    );

    const [taskStatusFilter, setTaskStatusFilter] = useState<TaskStatusFilter>(
        () => {
            const saved = localStorage.getItem('project_task_status_filter');
            return (saved as TaskStatusFilter) || 'active';
        }
    );
    const [orderBy, setOrderBy] = useState<string>('status:inProgressFirst');
    // Task uids in the user's manual order for this project.
    const [taskOrder, setTaskOrder] = useState<string[]>([]);
    const [taskSearchQuery, setTaskSearchQuery] = useState('');
    const [isSearchExpanded, setIsSearchExpanded] = useState(false);
    const [aiInsightsActive, setAiInsightsActive] = useState(false);
    const aiInsightsRef = useRef<ProjectAIInsightsHandle>(null);
    const [isShareModalOpen, setIsShareModalOpen] = useState(false);
    const [isEditPanelOpen, setIsEditPanelOpen] = useState(false);
    const hasSubProjects = Boolean(
        project?.SubProjects && project.SubProjects.length > 0
    );
    const [boardConfig, setBoardConfig] = useState<ProjectBoardConfig>(() =>
        defaultBoardConfig(false)
    );
    const [subProjectsListOverride, setSubProjectsListOverride] = useState<
        boolean | null
    >(null);

    useEffect(() => {
        if (!project?.uid) return;
        const uid = project.uid;
        setSubProjectsListOverride(null);
        setBoardConfig(readLocalBoardConfig(uid, hasSubProjects));
        let cancelled = false;
        loadRemoteBoardConfig(uid, hasSubProjects).then((remote) => {
            if (!cancelled && remote) setBoardConfig(remote);
        });
        return () => {
            cancelled = true;
        };
    }, [project?.uid, hasSubProjects]);

    const handleBoardConfigChange = useCallback(
        (next: ProjectBoardConfig) => {
            setBoardConfig(next);
            if (project?.uid) {
                void saveBoardConfig(project.uid, next);
            }
        },
        [project?.uid]
    );

    const subProjectsListExpanded =
        subProjectsListOverride !== null
            ? subProjectsListOverride
            : !(
                  view === 'board' &&
                  boardConfig.includeSubProjects &&
                  boardConfig.hideSubProjectsList
              );
    // TODO.md projects: the section a new task is written under.
    // Empty: the task stays in Cadence, whatever file the project follows.
    const [todoSection, setTodoSection] = useState<string>('');
    const sortOptions = useMemo(
        () => [
            {
                value: 'status:inProgressFirst',
                label: t('sort.status', 'Status'),
            },
            {
                value: 'created_at:desc',
                label: t('sort.created_at', 'Created At'),
            },
            { value: 'due_date:asc', label: t('sort.due_date', 'Due Date') },
            { value: 'priority:desc', label: t('sort.priority', 'Priority') },
            { value: 'custom:asc', label: t('sort.custom', 'Custom') },
        ],
        [t]
    );

    useEffect(() => {
        if (!areasStore.hasLoaded && !areasStore.isLoading) {
            areasStore.loadAreas();
        }
    }, [areasStore]);

    useEffect(() => {
        if (allProjects.length === 0) {
            fetchProjects()
                .then(setAllProjects)
                .catch(() => undefined);
        }
    }, [allProjects.length]);

    useEffect(() => {
        const storedSort = localStorage.getItem('project_order_by');
        const defaultSort = 'status:inProgressFirst';
        if (!storedSort || storedSort === 'created_at:desc') {
            setOrderBy(defaultSort);
            localStorage.setItem('project_order_by', defaultSort);
        } else {
            setOrderBy(storedSort);
        }
    }, []);

    // Edits saved from the task pane: update in place, or drop the task
    // when it was moved to another project.
    useTaskUpdatedEvent((saved) => {
        if (!project) return;
        if (
            saved.project_uid !== undefined &&
            saved.project_uid !== project.uid
        ) {
            setTasks((prev) => prev.filter((task) => task.uid !== saved.uid));
            return;
        }
        setTasks((prev) => mergeUpdatedTaskList(prev, saved, saved));
    });
    useTaskDeletedEvent((uid) =>
        setTasks((prev) => prev.filter((task) => task.uid !== uid))
    );

    // Bumped after something is captured, so new tasks and notes show up
    const [reloadKey, setReloadKey] = useState(0);
    const [isImportOpen, setIsImportOpen] = useState(false);
    const { requestComplete, completeDialog } = useCompleteProject();
    const projectPages = useProjectPages(project?.uid, () =>
        setReloadKey((key) => key + 1)
    );
    useEffect(
        () =>
            onCaptureSaved(() => {
                setReloadKey((key) => key + 1);
            }),
        []
    );
    // Changed on the phone, by an agent or in another window.
    useEffect(() => watchDataChanges(() => setReloadKey((key) => key + 1)), []);

    useEffect(() => {
        if (!uidSlug) return;
        const loadProjectData = async () => {
            try {
                if (!project) setLoading(true);
                setError(null);
                const projectData = await fetchProjectBySlug(uidSlug);
                setProject(projectData);
                setTasks(projectData.tasks || projectData.Tasks || []);
                if (projectData.uid) {
                    fetchTaskOrder({
                        scope: 'project',
                        project_uid: projectData.uid,
                    })
                        .then(setTaskOrder)
                        .catch(() => setTaskOrder([]));
                }
                const savedSort = localStorage.getItem('project_order_by');
                if (!savedSort && projectData.task_sort_order) {
                    setOrderBy(projectData.task_sort_order);
                }
                const fetchedNotes =
                    projectData.notes || projectData.Notes || [];
                setNotes(
                    fetchedNotes.map((note) => {
                        if (note.Tags && !note.tags) note.tags = note.Tags;
                        return note;
                    })
                );
                setLoading(false);
            } catch (err) {
                setError(projectLoadErrorFrom(err));
                setLoading(false);
            }
        };
        loadProjectData();
    }, [uidSlug, reloadKey]);

    // Where a week bar of the timeline starts (Profile > first day).
    const [firstDayOfWeek, setFirstDayOfWeek] = useState(1);
    useEffect(() => {
        getFirstDayOfWeek()
            .then(setFirstDayOfWeek)
            .catch(() => undefined);
    }, []);

    // Linking two bars of the timeline: `from` blocks `to`. The server may
    // push `to` (and what follows it) later, so the chart is read again.
    const handleTaskLink = async (from: Task, to: Task) => {
        if (!from.uid || !to.uid) return;
        try {
            await createTaskRelation(from.uid, to.uid, 'blocks');
        } catch {
            showErrorToast(
                t(
                    'projectTimeline.linkError',
                    'Could not link these tasks (already linked, or it would make a loop)'
                )
            );
            return;
        }
        await reloadProject();
    };

    const handleTaskUnlink = async (link: TaskLink) => {
        if (!link.uid) return;
        try {
            await deleteTaskRelation(link.from_uid, link.uid, link.to_uid);
        } catch {
            showErrorToast(
                t('projectTimeline.unlinkError', 'Could not remove the link')
            );
            return;
        }
        await reloadProject();
    };

    // Moving a bar on the timeline. Times of day are kept: sending a date
    // alone would turn a timed start or due into a whole-day one.
    const handleTaskDatesChange = async (task: Task, dates: TimelineDates) => {
        if (!task.uid) return;
        const payload: Partial<Task> & {
            month_of?: string;
        } = { ...dates };
        if (dates.start_date && task.start_time)
            payload.start_time = task.start_time;
        if (dates.due_date && task.due_has_time && task.due_time)
            payload.due_time = task.due_time;
        try {
            const saved = await updateTask(task.uid, payload);
            setTasks((prev) =>
                prev.map((item) =>
                    item.uid === task.uid
                        ? {
                              ...item,
                              start_date: saved.start_date ?? null,
                              start_time: saved.start_time ?? null,
                              due_date: saved.due_date,
                              due_time: saved.due_time ?? null,
                              due_has_time: saved.due_has_time,
                              week_of: saved.week_of ?? null,
                              month_of:
                                  (saved as Task & { month_of?: string | null })
                                      .month_of ?? null,
                          }
                        : item
                )
            );
            if (saved.pushed_tasks?.length) await reloadProject();
        } catch {
            showErrorToast(
                t('projectTimeline.saveError', 'Could not move the task')
            );
        }
    };

    // Dragging a card to another board column
    const handleTaskSectionChange = async (
        task: Task,
        sectionUid: string | null
    ) => {
        if (!task.uid) return;
        const previous = task.section_uid ?? null;
        const setSection = (value: string | null) =>
            setTasks((prev) =>
                prev.map((item) =>
                    item.uid === task.uid
                        ? { ...item, section_uid: value }
                        : item
                )
            );
        setSection(sectionUid);
        try {
            await updateTask(task.uid, { section_uid: sectionUid });
        } catch (error) {
            setSection(previous);
            throw error;
        }
    };

    // Puts the listed tasks, in order, into a board column and saves it.
    const handleColumnOrder = async (
        sectionUid: string | null,
        taskUids: string[]
    ) => {
        if (!project?.uid) return;
        const previous = tasks;
        const index = new Map(taskUids.map((uid, i) => [uid, i]));
        setTasks(
            tasks.map((item) =>
                item.uid && index.has(item.uid)
                    ? {
                          ...item,
                          section_uid: sectionUid,
                          section_position: index.get(item.uid),
                      }
                    : item
            )
        );
        try {
            await orderBoardColumn(project.uid, sectionUid, taskUids);
        } catch (error) {
            setTasks(previous);
            throw error;
        }
    };

    const handleTaskUpdate = async (updatedTask: Task) => {
        if (!updatedTask.id) return;
        const hasUpdatedData =
            updatedTask.parent_child_logic_executed !== undefined;
        if (hasUpdatedData) {
            setTasks((prev) =>
                prev.map((task) =>
                    task.id === updatedTask.id
                        ? {
                              ...task,
                              ...updatedTask,
                              subtasks:
                                  updatedTask.subtasks || task.subtasks || [],
                          }
                        : task
                )
            );
            return;
        }
        const response = await fetch(getApiPath(`task/${updatedTask.uid}`), {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'x-csrf-token': await getCsrfToken(),
            },
            credentials: 'include',
            body: JSON.stringify(updatedTask),
        });
        if (!response.ok) {
            await response.json();
            throw new Error('Failed to update task');
        }
        const savedTask = await response.json();
        const savedTaskProjectId = savedTask.project_id ?? null;
        const currentProjectId = project?.id ?? null;
        if (savedTaskProjectId !== currentProjectId) {
            setTasks(tasks.filter((task) => task.id !== updatedTask.id));
        } else {
            setTasks((prev) =>
                prev.map((task) =>
                    task.id === updatedTask.id
                        ? {
                              ...task,
                              ...savedTask,
                              subtasks:
                                  savedTask.subtasks ||
                                  updatedTask.subtasks ||
                                  task.subtasks ||
                                  [],
                          }
                        : task
                )
            );
        }
    };

    // Minimal "+ Add task" field: the new task joins this project.
    const handleInlineCreate = async (name: string, extras: Partial<Task>) => {
        if (!project?.uid) return;
        // A project named in the typed line wins over this page's project.
        const namesOtherProject = extras.project_id !== undefined;
        const created = await createTask({
            name,
            ...(namesOtherProject ? {} : { project_uid: project.uid }),
            status: 'not_started',
            completed_at: null,
            ...(isTodoMdProject(project) && todoSection
                ? { todo_section: todoSection }
                : {}),
            ...extras,
        } as Task);
        setTasks((prev) => [created, ...prev]);
    };

    // The outline changes parents and order: it reads the tasks again.
    const reloadProjectTasks = async () => {
        if (!uidSlug) return;
        const fresh = await fetchProjectBySlug(uidSlug);
        setTasks(fresh.tasks || fresh.Tasks || []);
    };

    const reloadProject = async () => {
        if (!uidSlug) return;
        const fresh = await fetchProjectBySlug(uidSlug);
        setProject(fresh);
        setTasks(fresh.tasks || fresh.Tasks || []);
    };

    // TODO.md projects: read the files again, then show what they now hold.
    const handleRereadTodoMd = async () => {
        await rescanTodoMd();
        await reloadProject();
    };

    const handleTaskDelete = async (taskUid: string | undefined) => {
        if (!taskUid) return;
        await deleteTask(taskUid);
        setTasks(tasks.filter((task) => task.uid !== taskUid));
    };

    // The check on a board card: saved here, then merged like a row's.
    const toggleFromCard = async (task: Task) => {
        if (!task.uid) return;
        try {
            handleTaskCompletionToggle(
                await toggleTaskCompletion(task.uid, task)
            );
        } catch {
            showErrorToast(
                t('task.statusUpdateError', 'Failed to update status')
            );
        }
    };

    const handleTaskCompletionToggle = (updatedTask: Task) => {
        if (!updatedTask.id) return;
        setTasks((prev) =>
            prev.map((task) =>
                task.id === updatedTask.id
                    ? {
                          ...task,
                          ...updatedTask,
                          subtasks: updatedTask.subtasks || task.subtasks || [],
                      }
                    : task
            )
        );
    };

    // Each field on the page saves on its own, so the page only patches what
    // changed and keeps the associations the response does not carry.
    const handleUpdateProject = async (patch: Partial<Project>) => {
        if (!project?.uid) return;
        try {
            const savedProject = await updateProject(project.uid, patch);
            setProject((prev) => ({
                ...prev,
                ...savedProject,
                area: savedProject.area || prev?.area,
                Area: (savedProject as any).Area || (prev as any)?.Area,
            }));
            projectsStore.setProjects(
                projectsStore.projects.map((p) =>
                    p.uid === savedProject.uid ? { ...p, ...savedProject } : p
                )
            );
        } catch (err) {
            showErrorToast(
                t('errors.projectSaveFailed', 'Failed to save project')
            );
            throw err;
        }
    };

    // After a completion the tasks may have changed too, so reload the page
    const handleProjectCompleted = (savedProject: Project) => {
        projectsStore.setProjects(
            projectsStore.projects.map((p) =>
                p.uid === savedProject.uid ? { ...p, ...savedProject } : p
            )
        );
        setReloadKey((key) => key + 1);
    };

    const handleEditBannerClick = () => {
        setIsBannerEditModalOpen(true);
    };

    const handleSaveAsTemplate = () => {
        setIsTemplateConfirmOpen(true);
    };

    const handleConfirmSaveAsTemplate = async () => {
        if (!project?.uid) return;
        try {
            await saveProjectAsTemplate(project.uid, { name: project.name });
            showSuccessToast(
                t('projects.savedAsTemplate', '"{{name}}" saved as template.', {
                    name: project.name,
                })
            );
        } catch {
            showErrorToast(
                t(
                    'projects.saveAsTemplateError',
                    'Failed to save project as template.'
                )
            );
        } finally {
            setIsTemplateConfirmOpen(false);
        }
    };

    const handleTogglePin = async () => {
        if (!project?.uid) return;
        const newValue = !project.pin_to_sidebar;
        const updatedProject = await updateProject(project.uid, {
            ...project,
            pin_to_sidebar: newValue,
        });
        setProject((prev) => ({ ...prev, ...updatedProject }));
        const currentProjects = projectsStore.projects;
        projectsStore.setProjects(
            currentProjects.map((p) =>
                p.uid === project.uid ? { ...p, pin_to_sidebar: newValue } : p
            )
        );
    };

    const handleSaveBanner = async (imageUrl: string) => {
        if (!project || !project.uid) return;

        const updatedProject = await updateProject(project.uid, {
            ...project,
            image_url: imageUrl,
        });

        setProject((prev) => ({
            ...updatedProject,
            area: updatedProject.area || prev?.area,
            Area: (updatedProject as any).Area || (prev as any)?.Area,
        }));

        // Update the global projects store
        const currentProjects = projectsStore.projects;
        const updatedProjects = currentProjects.map((p) =>
            p.id === updatedProject.id ? { ...p, image_url: imageUrl } : p
        );
        projectsStore.setProjects(updatedProjects);

        showSuccessToast(
            t('success.bannerUpdated', 'Banner updated successfully!')
        );
    };

    const handleTaskStatusFilterChange = (status: TaskStatusFilter) => {
        setTaskStatusFilter(status);
        localStorage.setItem('project_task_status_filter', status);
    };

    const handleSortChange = (newOrderBy: string) => {
        setOrderBy(newOrderBy);
        localStorage.setItem('project_order_by', newOrderBy);
    };

    const handleDeleteProject = async () => {
        if (!project?.uid) return;
        await deleteProject(project.uid);
        const updatedProjects = projectsStore.projects.filter(
            (p) => p.uid !== project.uid
        );
        projectsStore.setProjects(updatedProjects);
        navigate('/projects');
    };

    // The viewer gives up a project shared with them, then it leaves their lists
    const handleLeaveProject = async () => {
        setIsLeaveConfirmOpen(false);
        if (!project?.uid) return;
        try {
            await leaveShare('project', project.uid);
        } catch {
            showErrorToast(
                t('shares.leave.failed', 'Could not leave. Please try again.')
            );
            return;
        }
        projectsStore.setProjects(
            projectsStore.projects.filter((p) => p.uid !== project.uid)
        );
        showSuccessToast(
            t('shares.leave.left', 'You left "{{name}}"', {
                name: project.name,
            })
        );
        navigate('/projects');
    };

    // Opens the capture box on a task or note with this project filled in
    const openCaptureForProject = (target: 'task' | 'note' = 'task') => {
        if (!project) return;
        const token = /\s/.test(project.name)
            ? `+"${project.name}"`
            : `+${project.name}`;
        openCapture(target, null, `${token} `, {
            uid: project.uid,
            name: project.name,
        });
    };

    const handleDeleteNote = async (noteIdentifier: string) => {
        await apiDeleteNote(noteIdentifier);
        setNotes(
            notes.filter((n) => {
                const currentIdentifier =
                    n.uid ?? (n.id !== undefined ? String(n.id) : undefined);
                return currentIdentifier !== noteIdentifier;
            })
        );
        const globalNotes = useStore.getState().notesStore.notes;
        useStore.getState().notesStore.setNotes(
            globalNotes.filter((note) => {
                const currentIdentifier =
                    note.uid ??
                    (note.id !== undefined ? String(note.id) : undefined);
                return currentIdentifier !== noteIdentifier;
            })
        );
        setNoteToDelete(null);
        setIsConfirmDialogOpen(false);
    };

    // Unplaced tasks (never dragged) come first, newest first.
    const taskPositions = useMemo(
        () => new Map(taskOrder.map((uid, index) => [uid, index])),
        [taskOrder]
    );

    const compareTasks = useCallback(
        (a: Task, b: Task) => {
            const pinned = comparePinnedTasks(a, b);
            if (pinned !== 0) return pinned;
            if (orderBy.startsWith('custom:')) {
                const posA = a.uid ? taskPositions.get(a.uid) : undefined;
                const posB = b.uid ? taskPositions.get(b.uid) : undefined;
                if (posA === undefined || posB === undefined) {
                    if (posA !== posB) return posA === undefined ? -1 : 1;
                    return (
                        new Date(b.created_at || 0).getTime() -
                        new Date(a.created_at || 0).getTime()
                    );
                }
                return posA - posB;
            }
            const getStatusRank = (status: Task['status']) => {
                if (status === 'in_progress' || status === 1) return 0;
                if (status === 'not_started' || status === 0) return 1;
                if (status === 'planned' || status === 6) return 2;
                if (status === 'waiting' || status === 4) return 3;
                if (status === 'done' || status === 2) return 4;
                if (status === 'archived' || status === 3) return 5;
                return 6;
            };
            if (orderBy === 'status:inProgressFirst') {
                const rankA = getStatusRank(a.status);
                const rankB = getStatusRank(b.status);
                if (rankA !== rankB) return rankA - rankB;
                const dueA = a.due_date
                    ? new Date(a.due_date).getTime()
                    : Number.MAX_SAFE_INTEGER;
                const dueB = b.due_date
                    ? new Date(b.due_date).getTime()
                    : Number.MAX_SAFE_INTEGER;
                if (dueA !== dueB) return dueA - dueB;
                return (a.id || 0) - (b.id || 0);
            }
            const [field, direction] = orderBy.split(':');
            const isAsc = direction === 'asc';
            const compare = (valueA: any, valueB: any) => {
                if (valueA < valueB) return isAsc ? -1 : 1;
                if (valueA > valueB) return isAsc ? 1 : -1;
                return 0;
            };
            switch (field) {
                case 'name':
                    return compare(
                        a.name?.toLowerCase() || '',
                        b.name?.toLowerCase() || ''
                    );
                case 'due_date':
                    return compare(
                        a.due_date ? new Date(a.due_date).getTime() : 0,
                        b.due_date ? new Date(b.due_date).getTime() : 0
                    );
                case 'priority': {
                    const priorityMap = { high: 2, medium: 1, low: 0 };
                    const valueA =
                        typeof a.priority === 'string'
                            ? priorityMap[a.priority] || 0
                            : a.priority || 0;
                    const valueB =
                        typeof b.priority === 'string'
                            ? priorityMap[b.priority] || 0
                            : b.priority || 0;
                    return compare(valueA, valueB);
                }
                case 'status':
                    return compare(
                        typeof a.status === 'string' ? a.status : a.status || 0,
                        typeof b.status === 'string' ? b.status : b.status || 0
                    );
                case 'created_at':
                default:
                    return compare(
                        a.created_at ? new Date(a.created_at).getTime() : 0,
                        b.created_at ? new Date(b.created_at).getTime() : 0
                    );
            }
        },
        [orderBy, taskPositions]
    );

    // Dragging a task saves the project's order (the synced `order` of its
    // tasks) and switches the list to it, starting from the order on screen.
    // The outline always shows that order, so a move there leaves the
    // list's sort alone.
    const handleTaskReorder = async (
        orderedUids: string[],
        fromOutline = false
    ) => {
        if (!project?.uid) return;
        const fullOrder = (
            fromOutline
                ? sortByTaskOrder(tasks, taskOrder)
                : [...tasks].sort(compareTasks)
        )
            .filter((task) => task.uid)
            .map((task) => task.uid as string);
        const newOrder = mergeVisibleOrder(fullOrder, orderedUids);
        const prevOrder = taskOrder;
        const prevOrderBy = orderBy;
        const switchSort = !fromOutline && !orderBy.startsWith('custom:');
        setTaskOrder(newOrder);
        if (switchSort) handleSortChange('custom:asc');
        try {
            await saveTaskOrder(
                { scope: 'project', project_uid: project.uid },
                newOrder
            );
        } catch (error) {
            console.error('Error saving task order:', error);
            setTaskOrder(prevOrder);
            if (switchSort) handleSortChange(prevOrderBy);
            showErrorToast(
                t('tasks.reorderError', 'Failed to save task order')
            );
        }
    };

    const displayTasks = useMemo(() => {
        let filteredTasks = tasks.filter((task) =>
            matchesTaskStatusFilter(task.status, taskStatusFilter)
        );
        if (taskSearchQuery.trim()) {
            const query = taskSearchQuery.toLowerCase();
            filteredTasks = filteredTasks.filter(
                (task) =>
                    task.name.toLowerCase().includes(query) ||
                    task.original_name?.toLowerCase().includes(query) ||
                    task.note?.toLowerCase().includes(query)
            );
        }
        return [...filteredTasks].sort(compareTasks);
    }, [tasks, taskStatusFilter, taskSearchQuery, compareTasks]);

    const outlineTasks = useMemo(
        () => sortByTaskOrder(displayTasks, taskOrder),
        [displayTasks, taskOrder]
    );

    const { taskStats, nextBestAction } = useProjectMetrics(
        tasks,
        handleTaskUpdate,
        t,
        showSuccessToast,
        project?.next_task_uid
    );

    // The pick follows the project; the server clears it when the task is
    // done, deleted or moved, and the page forgets it in step.
    const designatedOpen = tasks.some(
        (task) =>
            task.uid === project?.next_task_uid && !isTaskCompleted(task.status)
    );
    const nextActionContext = useMemo(
        () => ({
            nextTaskUid: designatedOpen
                ? (project?.next_task_uid ?? null)
                : null,
            setNextAction: async (taskUid: string | null) => {
                await handleUpdateProject({ next_task_uid: taskUid });
            },
        }),
        [designatedOpen, project?.next_task_uid, project?.uid]
    );

    if (loading)
        return <LoadingSpinner message={t('common.loading', 'Loading...')} />;
    if (error) return <ProjectUnavailable reason={error} />;
    if (!project) return <ProjectUnavailable reason="notFound" />;

    const renderStatusFilter = () => (
        <div className="space-y-3">
            <div>
                <div className="px-3 py-2 text-xs font-bold text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-900/50 border-t border-b border-gray-200 dark:border-gray-700">
                    {t('tasks.show', 'Show')}
                </div>
                <div className="py-1 space-y-1">
                    {[
                        { key: 'active', label: t('tasks.open', 'Open') },
                        { key: 'all', label: t('tasks.all', 'All') },
                        {
                            key: 'completed',
                            label: t('tasks.completed', 'Completed'),
                        },
                    ].map((opt) => {
                        const isActive = taskStatusFilter === opt.key;
                        return (
                            <button
                                key={opt.key}
                                type="button"
                                onClick={() =>
                                    handleTaskStatusFilterChange(
                                        opt.key as TaskStatusFilter
                                    )
                                }
                                className={`w-full text-left px-3 py-2 text-sm transition-colors flex items-center justify-between ${
                                    isActive
                                        ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400'
                                        : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                                }`}
                            >
                                <span>{opt.label}</span>
                                {isActive && <CheckIcon className="h-4 w-4" />}
                            </button>
                        );
                    })}
                </div>
            </div>
            <div>
                <div className="px-3 py-2 text-xs font-bold text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-900/50 border-t border-b border-gray-200 dark:border-gray-700">
                    {t('tasks.direction', 'Direction')}
                </div>
                <div className="py-1">
                    {[
                        {
                            key: 'asc',
                            label: t('tasks.ascending', 'Ascending'),
                        },
                        {
                            key: 'desc',
                            label: t('tasks.descending', 'Descending'),
                        },
                    ].map((dir) => {
                        const currentDirection = orderBy.split(':')[1] || 'asc';
                        const isActive = currentDirection === dir.key;
                        return (
                            <button
                                key={dir.key}
                                onClick={() => {
                                    const [field] = orderBy.split(':');
                                    const newOrderBy = `${field}:${dir.key}`;
                                    handleSortChange(newOrderBy);
                                }}
                                className={`w-full text-left px-3 py-2 text-sm transition-colors flex items-center justify-between ${
                                    isActive
                                        ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400'
                                        : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                                }`}
                            >
                                <span>{dir.label}</span>
                                {isActive && <CheckIcon className="h-4 w-4" />}
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );

    return (
        <NextActionContext.Provider value={nextActionContext}>
            <PageShell template="board">
                <ProjectHero
                    project={project}
                    hideBanner={view === 'board'}
                    nextAction={nextBestAction}
                    areas={areas}
                    t={t}
                    doneCount={taskStats.completed}
                    totalCount={taskStats.total}
                    onUpdate={handleUpdateProject}
                    onComplete={() =>
                        requestComplete(
                            project,
                            taskStats.total - taskStats.completed,
                            handleProjectCompleted
                        )
                    }
                    onDeleteClick={() => {
                        setNoteToDelete(null);
                        setIsConfirmDialogOpen(true);
                    }}
                    onShareClick={() => setIsShareModalOpen(true)}
                    onLeaveClick={() => setIsLeaveConfirmOpen(true)}
                    onSaveAsTemplate={
                        templatesEnabled ? handleSaveAsTemplate : undefined
                    }
                    pageActions={
                        projectPages.pages.length > 0
                            ? [
                                  {
                                      key: 'pages-markdown',
                                      label: t(
                                          'projectPages.copyMarkdown',
                                          'Copy the pages as Markdown'
                                      ),
                                      onSelect: () =>
                                          void projectPages.copyMarkdown(),
                                  },
                                  {
                                      key: 'pages-check',
                                      label: t(
                                          'projectPages.check',
                                          'Check the pages'
                                      ),
                                      onSelect: () => void projectPages.check(),
                                  },
                              ]
                            : undefined
                    }
                    onEditBannerClick={handleEditBannerClick}
                    onEditClick={() => setIsEditPanelOpen(true)}
                    onTogglePin={handleTogglePin}
                    onReread={handleRereadTodoMd}
                    onImportClick={() => setIsImportOpen(true)}
                    onExport={(format) =>
                        exportTasks(format, { project_uid: project.uid }).catch(
                            (e: Error) =>
                                showErrorToast(spreadsheetErrorText(t, e))
                        )
                    }
                />

                {isImportOpen && project.uid && (
                    <ImportWizard
                        projectUid={project.uid}
                        onClose={() => setIsImportOpen(false)}
                        onImported={() => setReloadKey((key) => key + 1)}
                    />
                )}

                {project.handoff_state && (
                    <section
                        aria-label={t(
                            'projectBoard.handoffTitle',
                            'Current state'
                        )}
                        data-testid="project-handoff-banner"
                        className={`mb-4 ${PAGE_GUTTER}`}
                    >
                        <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 px-3.5 py-2.5 text-xs dark:border-indigo-900/50 dark:bg-indigo-950/30">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
                                    {project.handoff_state.section ||
                                        t(
                                            'projectBoard.handoffTitle',
                                            'Current state'
                                        )}
                                </span>
                                {project.handoff_state.branch && (
                                    <span className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[11px] text-gray-700 dark:bg-gray-900/80 dark:text-gray-300">
                                        {project.handoff_state.branch}
                                    </span>
                                )}
                            </div>
                            {project.handoff_state.next_action && (
                                <p className="mt-1 font-medium text-gray-900 dark:text-gray-100">
                                    → {project.handoff_state.next_action}
                                </p>
                            )}
                            {project.handoff_state.blockers && (
                                <p className="mt-1 text-amber-800 dark:text-amber-300">
                                    ⚠ {project.handoff_state.blockers}
                                </p>
                            )}
                        </div>
                    </section>
                )}

                {project.SubProjects && project.SubProjects.length > 0 && (
                    <section
                        aria-labelledby="sub-projects-heading"
                        className={`mb-4 ${PAGE_GUTTER}`}
                    >
                        <button
                            type="button"
                            id="sub-projects-heading"
                            aria-expanded={subProjectsListExpanded}
                            data-testid="sub-projects-toggle"
                            onClick={() =>
                                setSubProjectsListOverride(
                                    !subProjectsListExpanded
                                )
                            }
                            className="mb-2 inline-flex items-center gap-1.5 text-sm font-semibold text-gray-700 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"
                        >
                            <ChevronRightIcon
                                className={`h-3.5 w-3.5 transition-transform ${
                                    subProjectsListExpanded ? 'rotate-90' : ''
                                }`}
                            />
                            {t('projects.subProjects', 'Sub-projects')}
                            <span className="text-xs font-normal tabular-nums text-gray-500 dark:text-gray-400">
                                ({project.SubProjects.length})
                            </span>
                        </button>
                        {subProjectsListExpanded && (
                            <ul className="overflow-hidden rounded-xl bg-white dark:bg-gray-900">
                                {project.SubProjects.map((subProject) => (
                                    <li
                                        key={subProject.uid}
                                        className="border-b border-gray-100 last:border-b-0 dark:border-gray-800"
                                    >
                                        <Link
                                            to={`/project/${createUidSlug(subProject.uid, subProject.name)}`}
                                            className="flex items-center gap-3 px-3 py-2.5 text-sm text-gray-900 hover:bg-gray-50 dark:text-gray-100 dark:hover:bg-gray-800"
                                        >
                                            <EntityIcon
                                                icon={subProject.icon}
                                                className="h-4 w-4 text-gray-500 dark:text-gray-400"
                                                fallback={
                                                    <FolderIcon className="h-4 w-4 shrink-0 text-gray-500 dark:text-gray-400" />
                                                }
                                            />
                                            <span className="min-w-0 flex-1 truncate">
                                                {subProject.name}
                                            </span>
                                            {!!subProject.open_tasks_count && (
                                                <span className="text-xs tabular-nums text-gray-500 dark:text-gray-400">
                                                    {
                                                        subProject.open_tasks_count
                                                    }
                                                </span>
                                            )}
                                            <ChevronRightIcon className="h-4 w-4 shrink-0 text-gray-400" />
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                )}

                <div className={`w-full ${PAGE_GUTTER}`}>
                    <div className="w-full">
                        <div className="mb-4">
                            {/* On a phone the view tabs scroll sideways
                                inside their row, so the actions never push
                                the page wider than the screen. */}
                            <div className="flex items-center justify-between gap-2 min-h-[2.5rem]">
                                <Segmented
                                    aria-label={t(
                                        'project.views',
                                        'Project views'
                                    )}
                                    selected={view}
                                    onSelect={(id) =>
                                        changeView(id as ProjectViewTab)
                                    }
                                    options={projectViewTabs(isMinimal).map(
                                        (tab) => ({
                                            id: tab,
                                            testId: `project-view-${tab}`,
                                            label:
                                                tab === 'tasks'
                                                    ? t('tasks.title', 'Tasks')
                                                    : tab === 'outline'
                                                      ? t(
                                                            'outline.title',
                                                            'Outline'
                                                        )
                                                      : tab === 'board'
                                                        ? t(
                                                              'projectBoard.title',
                                                              'Board'
                                                          )
                                                        : tab === 'calendar'
                                                          ? t(
                                                                'viewType.calendar',
                                                                'Calendar'
                                                            )
                                                          : t(
                                                                'projectTimeline.title',
                                                                'Timeline'
                                                            ),
                                            count:
                                                tab === 'tasks'
                                                    ? openTaskCount
                                                    : undefined,
                                        })
                                    )}
                                />

                                {
                                    <div className="flex shrink-0 items-center justify-end gap-2 sm:gap-4">
                                        {/* The Minimal task list and the
                                            outline have their own
                                            "+ Add task" line below. */}
                                        {!(isMinimal && view === 'tasks') &&
                                            view !== 'outline' && (
                                                <NewItemButton
                                                    label={t(
                                                        'capture.add',
                                                        'Add'
                                                    )}
                                                    onClick={() =>
                                                        openCaptureForProject()
                                                    }
                                                    testId="project-add-button"
                                                />
                                            )}
                                        {aiAssistantEnabled && (
                                            <button
                                                onClick={() =>
                                                    aiInsightsRef.current?.activate()
                                                }
                                                className={`flex items-center transition-all duration-300 focus:outline-none focus:ring-0 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset rounded-lg p-1.5 sm:p-2 ${
                                                    aiInsightsActive
                                                        ? 'bg-indigo-100 dark:bg-indigo-900/40'
                                                        : 'bg-gray-100 dark:bg-gray-800 hover:bg-indigo-50 dark:hover:bg-indigo-900/30'
                                                }`}
                                                aria-pressed={aiInsightsActive}
                                                aria-label={t(
                                                    'aiAssistant.projectInsightsTitle',
                                                    'AI Insights'
                                                )}
                                                title={t(
                                                    'aiAssistant.projectInsightsTitle',
                                                    'AI Insights'
                                                )}
                                            >
                                                <SparklesIcon
                                                    className={`h-4 w-4 sm:h-5 sm:w-5 ${
                                                        aiInsightsActive
                                                            ? 'text-indigo-600 dark:text-indigo-300'
                                                            : 'text-gray-600 dark:text-gray-200'
                                                    }`}
                                                />
                                            </button>
                                        )}
                                        <button
                                            onClick={() =>
                                                setIsSearchExpanded((v) => !v)
                                            }
                                            className={`flex items-center transition-all duration-300 focus:outline-none focus:ring-0 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-inset rounded-lg p-1.5 sm:p-2 ${
                                                isSearchExpanded
                                                    ? 'bg-blue-50/70 dark:bg-blue-900/20'
                                                    : 'bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700'
                                            }`}
                                            aria-expanded={isSearchExpanded}
                                            aria-label={
                                                isSearchExpanded
                                                    ? t(
                                                          'common.hideSearch',
                                                          'Collapse search panel'
                                                      )
                                                    : t(
                                                          'common.showSearch',
                                                          'Show search input'
                                                      )
                                            }
                                        >
                                            <MagnifyingGlassIcon className="h-4 w-4 sm:h-5 sm:w-5 text-gray-600 dark:text-gray-200" />
                                        </button>
                                        <IconSortDropdown
                                            options={sortOptions}
                                            value={orderBy}
                                            onChange={handleSortChange}
                                            ariaLabel={t(
                                                'projects.sortTasks',
                                                'Sort tasks'
                                            )}
                                            title={t(
                                                'projects.sortTasks',
                                                'Sort tasks'
                                            )}
                                            dropdownLabel={t(
                                                'tasks.sortBy',
                                                'Sort by'
                                            )}
                                            footerContent={renderStatusFilter()}
                                        />
                                    </div>
                                }
                            </div>
                        </div>

                        {
                            <>
                                <div className="mb-6">
                                    <ProjectAIInsights
                                        ref={aiInsightsRef}
                                        project={project}
                                        taskStats={taskStats}
                                        onActiveChange={setAiInsightsActive}
                                    />
                                </div>

                                <div
                                    className={`transition-all duration-300 ease-in-out ${
                                        isSearchExpanded
                                            ? 'max-h-24 opacity-100 mb-4'
                                            : 'max-h-0 opacity-0 mb-0'
                                    } overflow-hidden`}
                                >
                                    <div className="flex items-center bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-md shadow-sm px-4 py-3">
                                        <MagnifyingGlassIcon className="h-5 w-5 text-gray-600 dark:text-gray-300 mr-2" />
                                        <input
                                            type="text"
                                            placeholder={t(
                                                'tasks.searchPlaceholder',
                                                'Search tasks...'
                                            )}
                                            value={taskSearchQuery}
                                            onChange={(e) =>
                                                setTaskSearchQuery(
                                                    e.target.value
                                                )
                                            }
                                            className="w-full bg-transparent border-none focus:ring-0 focus:outline-none dark:text-white"
                                        />
                                    </div>
                                </div>

                                {view === 'board' ? (
                                    <ProjectControlBoard
                                        project={project}
                                        tasks={displayTasks}
                                        config={boardConfig}
                                        onChangeConfig={handleBoardConfigChange}
                                        onMoveTaskSection={
                                            handleTaskSectionChange
                                        }
                                        onOrderColumn={handleColumnOrder}
                                        readOnly={project.access_level === 'ro'}
                                        onOpenTask={openTaskInSheet}
                                        onToggleTask={toggleFromCard}
                                        onReloadParent={() =>
                                            setReloadKey((k) => k + 1)
                                        }
                                        t={t}
                                    />
                                ) : view === 'calendar' ? (
                                    <TaskMonthCalendar
                                        tasks={displayTasks}
                                        onOpenTask={openTaskInSheet}
                                        onMoveDue={(task, dueDate) =>
                                            handleTaskUpdate({
                                                ...task,
                                                due_date: dueDate,
                                            })
                                        }
                                    />
                                ) : view === 'outline' ? (
                                    <ProjectOutline
                                        tasks={outlineTasks}
                                        projectUid={project.uid as string}
                                        onReorder={(uids) =>
                                            handleTaskReorder(uids, true)
                                        }
                                        onReload={reloadProjectTasks}
                                        readOnly={project.access_level === 'ro'}
                                        structureLocked={isTodoMdProject(
                                            project
                                        )}
                                    />
                                ) : view === 'timeline' ? (
                                    <ProjectTimeline
                                        project={project}
                                        tasks={displayTasks}
                                        links={project.task_links || []}
                                        onDatesChange={handleTaskDatesChange}
                                        onOpenTask={openTaskInSheet}
                                        onLink={handleTaskLink}
                                        onUnlink={handleTaskUnlink}
                                        readOnly={project.access_level === 'ro'}
                                        firstDayOfWeek={firstDayOfWeek}
                                        t={t}
                                        language={i18n.language}
                                    />
                                ) : (
                                    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_18rem] xl:grid-cols-[minmax(0,1fr)_20rem] gap-6 items-start">
                                        <div className="min-w-0 space-y-4">
                                            <ProjectTasksSection
                                                displayTasks={displayTasks}
                                                onTaskUpdate={handleTaskUpdate}
                                                onTaskCompletionToggle={
                                                    handleTaskCompletionToggle
                                                }
                                                onTaskDelete={handleTaskDelete}
                                                onToggleToday={undefined}
                                                allProjects={allProjects}
                                                showCompleted={
                                                    taskStatusFilter !==
                                                    'active'
                                                }
                                                taskSearchQuery={
                                                    taskSearchQuery
                                                }
                                                onTaskReorder={(uids) =>
                                                    handleTaskReorder(uids)
                                                }
                                                onInlineCreate={
                                                    isMinimal
                                                        ? handleInlineCreate
                                                        : undefined
                                                }
                                                todoSection={
                                                    isTodoMdProject(project)
                                                        ? todoSection
                                                        : undefined
                                                }
                                                onTodoSectionChange={
                                                    setTodoSection
                                                }
                                                completedTasks={tasks}
                                                completedListKey={`project:${project.uid}`}
                                                t={t}
                                            />
                                            <ProjectPages
                                                pages={projectPages.pages}
                                                checks={projectPages.checks}
                                                onCreateTask={(page) =>
                                                    void projectPages.createTaskFrom(
                                                        page
                                                    )
                                                }
                                                onEdit={projectPages.edit}
                                                onRemove={(page) =>
                                                    void projectPages.remove(
                                                        page
                                                    )
                                                }
                                            />
                                        </div>

                                        <div className="space-y-4">
                                            <ProjectOverviewRail
                                                project={project}
                                                areas={areas}
                                                notes={notes}
                                                t={t}
                                                onUpdate={handleUpdateProject}
                                                onShareClick={() =>
                                                    setIsShareModalOpen(true)
                                                }
                                                onCreateNote={() =>
                                                    openCaptureForProject(
                                                        'note'
                                                    )
                                                }
                                                onOpenNote={setPreviewNote}
                                                onTodoMdChanged={reloadProject}
                                            />
                                            {attachmentsApi && (
                                                <ProjectAttachmentsWidget
                                                    api={attachmentsApi}
                                                    t={t}
                                                />
                                            )}
                                        </div>
                                    </div>
                                )}
                            </>
                        }

                        {previewNote && (
                            <NoteSidePanel
                                note={previewNote}
                                onClose={() => setPreviewNote(null)}
                                onSaved={(saved) => {
                                    const savedProjectUid =
                                        saved.project_uid ??
                                        saved.project?.uid ??
                                        saved.Project?.uid;
                                    setNotes((prev) =>
                                        savedProjectUid &&
                                        savedProjectUid !== project.uid
                                            ? // Moved to another project
                                              prev.filter(
                                                  (n) => n.uid !== saved.uid
                                              )
                                            : prev.map((n) =>
                                                  n.uid === saved.uid
                                                      ? { ...n, ...saved }
                                                      : n
                                              )
                                    );
                                    const { notesStore } = useStore.getState();
                                    notesStore.setNotes(
                                        notesStore.notes.map((n) =>
                                            n.uid === saved.uid ? saved : n
                                        )
                                    );
                                }}
                                onDelete={(note) => {
                                    setPreviewNote(null);
                                    setNoteToDelete(note);
                                    setIsConfirmDialogOpen(true);
                                }}
                            />
                        )}

                        <BannerEditModal
                            isOpen={isBannerEditModalOpen}
                            onClose={() => setIsBannerEditModalOpen(false)}
                            onSave={handleSaveBanner}
                            currentImageUrl={project.image_url}
                        />

                        {isEditPanelOpen && (
                            <ProjectModal
                                isOpen={isEditPanelOpen}
                                onClose={() => setIsEditPanelOpen(false)}
                                onSave={handleUpdateProject}
                                onDelete={handleDeleteProject}
                                project={project}
                                areas={areas}
                            />
                        )}

                        {isShareModalOpen && (
                            <ProjectShareModal
                                isOpen={isShareModalOpen}
                                onClose={() => setIsShareModalOpen(false)}
                                project={project}
                            />
                        )}

                        {isConfirmDialogOpen && noteToDelete && (
                            <ConfirmDialog
                                title={t('modals.deleteNote.title')}
                                message={`Are you sure you want to delete the note "${noteToDelete.title}"?`}
                                onConfirm={() => {
                                    const identifier =
                                        noteToDelete?.uid ??
                                        (noteToDelete?.id !== undefined
                                            ? String(noteToDelete.id)
                                            : null);
                                    if (identifier)
                                        handleDeleteNote(identifier);
                                }}
                                onCancel={() => {
                                    setIsConfirmDialogOpen(false);
                                    setNoteToDelete(null);
                                }}
                            />
                        )}
                        {isConfirmDialogOpen && !noteToDelete && (
                            <ConfirmDialog
                                title={t(
                                    'modals.deleteProject.title',
                                    'Delete Project'
                                )}
                                message={t(
                                    'modals.deleteProject.message',
                                    'Deleting this project will remove the project only. All items inside will be retained but will no longer belong to any project. Continue?',
                                    { projectName: project?.name }
                                )}
                                onConfirm={handleDeleteProject}
                                onCancel={() => setIsConfirmDialogOpen(false)}
                            />
                        )}
                        {isTemplateConfirmOpen && (
                            <ConfirmDialog
                                title={t(
                                    'modals.saveAsTemplate.title',
                                    'Save as Template'
                                )}
                                message={t(
                                    'modals.saveAsTemplate.message',
                                    'Save "{{name}}" as a template? This will create a reusable template based on this project.',
                                    { name: project?.name }
                                )}
                                onConfirm={handleConfirmSaveAsTemplate}
                                onCancel={() => setIsTemplateConfirmOpen(false)}
                                confirmButtonText={t('common.save', 'Save')}
                            />
                        )}
                        {isLeaveConfirmOpen && (
                            <ConfirmDialog
                                title={t(
                                    'shares.leave.projectTitle',
                                    'Leave project'
                                )}
                                message={t(
                                    'shares.leave.projectMessage',
                                    'You will no longer see "{{name}}" or its tasks, and your open tasks there will be unassigned. The person who shared it will be told.',
                                    { name: project?.name }
                                )}
                                onConfirm={handleLeaveProject}
                                onCancel={() => setIsLeaveConfirmOpen(false)}
                                confirmButtonText={t(
                                    'shares.leave.action',
                                    'Leave'
                                )}
                            />
                        )}
                        {completeDialog}
                    </div>
                </div>
            </PageShell>
        </NextActionContext.Provider>
    );
};

export default ProjectDetails;
