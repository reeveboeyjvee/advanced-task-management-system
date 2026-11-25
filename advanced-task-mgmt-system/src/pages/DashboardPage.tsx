import { useMemo } from 'react';
import { addDays, isBefore, isWithinInterval } from 'date-fns';
import { useTaskState, useProjectState, useAppStatus } from '../state/StateContext';
import { getMalaysiaToday } from '../logic/taskFilters';
import { parseDateOnly } from '../utils/dateUtils';
import { useSearchParams } from 'react-router';
import type { Task, TaskPriority, TaskStatus } from '../types/task';
import '../styles/Dashboard.css';
import StatCard from '../features/dashboard/StatCard';
import StatusChart from '../features/dashboard/StatusChart';
import PriorityChart from '../features/dashboard/PriorityChart';
import OverdueList from '../features/dashboard/OverdueList';
import UpcomingList from '../features/dashboard/UpcomingList';
import ProgressSummary from '../features/dashboard/ProgressSummary';

export default function DashboardPage() {
    const [searchParams] = useSearchParams();
    const projectId = searchParams.get('projectId');

    const { tasks } = useTaskState();
    const { projects } = useProjectState();
    const { isLoading, error, refreshData } = useAppStatus();

    // Calculate dashboard statistics only when the source data changes.
    const dashboardData = useMemo(() => {
        // Keep active main tasks only, excluding archived tasks, deleted tasks and subtasks.
        const mainTasks = tasks.filter(
            (task) =>
                task.archived_at === null &&
                task.deleted_at === null &&
                task.parent_task_id === null,
        );

        // Apply the selected project filter when one is provided.
        const displayedTasks = projectId
            ? mainTasks.filter((task) => task.project_id === projectId)
            : mainTasks;

        const statusCounts: Record<TaskStatus, number> = {
            Backlog: 0,
            'To Do': 0,
            'In Progress': 0,
            'In Review': 0,
            Done: 0,
        };

        const priorityCounts: Record<TaskPriority, number> = {
            Low: 0,
            Medium: 0,
            High: 0,
            Urgent: 0,
        };

        let completedTasks = 0;

        // Count task statuses and priorities in one pass.
        displayedTasks.forEach((task) => {
            statusCounts[task.status] += 1;
            priorityCounts[task.priority] += 1;

            if (task.status === 'Done') {
                completedTasks += 1;
            }
        });

        const totalTasks = displayedTasks.length;

        const completionPercentage =
            totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

        // Prepare task counters for each project.
        const projectTaskCounts = new Map<string, { totalTasks: number; completedTasks: number }>();

        projects.forEach((project) => {
            projectTaskCounts.set(project.id, {
                totalTasks: 0,
                completedTasks: 0,
            });
        });

        // Aggregate project task statistics in a single pass.
        mainTasks.forEach((task) => {
            if (task.project_id === null) {
                return;
            }

            const projectCounts = projectTaskCounts.get(task.project_id);

            if (!projectCounts) {
                return;
            }

            projectCounts.totalTasks += 1;

            if (task.status === 'Done') {
                projectCounts.completedTasks += 1;
            }
        });

        const projectProgress = projects.map((project) => {
            const counts = projectTaskCounts.get(project.id);
            const projectTotalTasks = counts?.totalTasks ?? 0;
            const projectCompletedTasks = counts?.completedTasks ?? 0;

            const progress =
                projectTotalTasks === 0
                    ? 0
                    : Math.round((projectCompletedTasks / projectTotalTasks) * 100);

            return {
                ...project,
                totalTasks: projectTotalTasks,
                completedTasks: projectCompletedTasks,
                progress,
            };
        });

        // Calculate date boundaries once instead of once per task.
        const today = getMalaysiaToday();
        const sevenDaysLater = addDays(today, 7);

        const overdueTasks: Task[] = [];
        const upcomingTasks: Task[] = [];

        // Classify overdue and upcoming tasks in one pass.
        displayedTasks.forEach((task) => {
            if (task.status === 'Done' || !task.due_date) {
                return;
            }

            const dueDate = parseDateOnly(task.due_date);

            if (!dueDate) {
                return;
            }

            if (isBefore(dueDate, today)) {
                overdueTasks.push(task);
            } else if (isWithinInterval(dueDate, { start: today, end: sevenDaysLater })) {
                upcomingTasks.push(task);
            }
        });

        return {
            totalTasks,
            completedTasks,
            completionPercentage,
            projectProgress,
            statusCounts,
            priorityCounts,
            overdueTasks,
            upcomingTasks,
        };
    }, [tasks, projects, projectId]);

    const {
        totalTasks,
        completedTasks,
        completionPercentage,
        projectProgress,
        statusCounts,
        priorityCounts,
        overdueTasks,
        upcomingTasks,
    } = dashboardData;

    if (isLoading) {
        return (
            <div className="dashboard-page">
                <div className="dashboard-heading">
                    <h1 className="dashboard-page-title">Dashboard</h1>
                    <p>Loading dashboard data...</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="dashboard-page">
                <div className="dashboard-heading">
                    <h1 className="dashboard-page-title">Dashboard</h1>
                    <p role="alert">{error}</p>
                </div>
                <button type="button" onClick={refreshData}>
                    Try Again
                </button>
            </div>
        );
    }

    const projectExists = projects.some((project) => project.id === projectId);

    if (projectId && !projectExists) {
        return (
            <div className="dashboard-page">
                <div className="dashboard-heading">
                    <h1 className="dashboard-page-title">Dashboard</h1>
                    <p role="status">This project is unavailable or no longer exists.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="dashboard-page">
            <div className="dashboard-heading">
                <h1 className="dashboard-page-title">Dashboard</h1>
                <p>Your workload at a glance.</p>
            </div>

            {/* Main dashboard statistics */}
            <section className="dashboard-stats">
                <StatCard value={totalTasks} label="Total Active Tasks" />
                <StatCard
                    value={`${completionPercentage}%`}
                    label="Completion Rate"
                    description={`Completed ${completedTasks} out of ${totalTasks} tasks`}
                />
                <StatCard value={overdueTasks.length} label="Overdue tasks" />
                <StatCard
                    value={upcomingTasks.length}
                    label="Upcoming tasks (Due in the next 7 days)"
                />
            </section>

            {/* Display both task distribution cards side by side. */}
            <div className="dashboard-chart-grid">
                <StatusChart statusCounts={statusCounts} totalTasks={totalTasks} />
                <PriorityChart priorityCounts={priorityCounts} totalTasks={totalTasks} />
            </div>

            {/* Display overdue and upcoming task deadlines. */}
            <div className="dashboard-deadline-grid">
                <OverdueList overdueTasks={overdueTasks} />
                <UpcomingList upcomingTasks={upcomingTasks} />
            </div>

            {/* Display the completion progress of each active project. */}
            <ProgressSummary projectProgress={projectProgress} />
        </div>
    );
}
