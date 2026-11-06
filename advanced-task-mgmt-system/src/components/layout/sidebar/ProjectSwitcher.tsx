import type { Project } from '../../../types/project';
import { useNavigate, useSearchParams } from 'react-router';

interface ProjectSwitcherProps {
    projects: Project[];
    isLoading: boolean;
}

function ProjectSwitcher({ projects, isLoading }: ProjectSwitcherProps) {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const selectedProjectId = searchParams.get('projectId') ?? '';

    function handleProjectChange(projectId: string) {
        navigate(projectId ? `/tasks?projectId=${encodeURIComponent(projectId)}` : '/tasks');
    }

    return (
        <div className="project-switcher">
            <select
                aria-label="Select project"
                name="select-project"
                id="select-project"
                value={selectedProjectId}
                onChange={(event) => handleProjectChange(event.target.value)}
            >
                <option value="">All Projects</option>
                {isLoading && projects.length === 0 && (
                    <option value="" disabled>
                        Loading projects...
                    </option>
                )}
                {!isLoading && projects.length === 0 && (
                    <option value="" disabled>
                        No projects yet
                    </option>
                )}
                {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                        {project.name}
                    </option>
                ))}
            </select>
        </div>
    );
}

export default ProjectSwitcher;
