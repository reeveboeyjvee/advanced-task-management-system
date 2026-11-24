interface ProjectProgress {
    // Basic project information.
    id: string;
    name: string;
    color: string | null;

    // Calculated task statistics for this project.
    totalTasks: number;
    completedTasks: number;
    progress: number;
}

// Define the information this component receives from DashboardPage.
interface ProgressSummaryProps {
    projectProgress: ProjectProgress[];
}

export default function ProgressSummary({ projectProgress }: ProgressSummaryProps) {
    return (
        <section className="dashboard-project-card">
            <h2>Project progress</h2>
            {/* Display a message when there are no active projects. */}
            {projectProgress.length === 0 ? (
                <p className="dashboard-card-empty">No active projects available.</p>
            ) : (
                <div className="dashboard-project-list">
                    {projectProgress.map((project) => (
                        <div className="dashboard-project-item" key={project.id}>
                            <div className="dashboard-project-info">
                                <span>{project.name}</span>
                                <span>{project.progress}%</span>
                            </div>
                            <div className="dashboard-project-progress-track">
                                <div
                                    className="dashboard-project-progress-fill"
                                    style={{
                                        width: `${project.progress}%`,
                                        // Use the project's saved colour. If no colour exists, use blue.
                                        backgroundColor: project.color ?? '#3B82F6',
                                    }}
                                />
                            </div>
                            <p>
                                {project.completedTasks} of {project.totalTasks} tasks completed
                            </p>
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
}
