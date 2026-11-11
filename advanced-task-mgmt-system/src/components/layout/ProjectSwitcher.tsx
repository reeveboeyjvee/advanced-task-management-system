import { useSearchParams } from 'react-router';
import type { Project } from '../../types/project';

interface ProjectSwitcherProps {
    projects: Project[];
    isLoading: boolean;
}

// Allows users to select which project's tasks they want to view.
function ProjectSwitcher({ projects, isLoading }: ProjectSwitcherProps) {
    // Read and update the URL query parameters using React Router.
    const [searchParams, setSearchParams] = useSearchParams();

    // An empty projectId means the user selected All Projects.
    const selectedProjectId = searchParams.get('projectId') ?? '';

    // Only show active projects in the dropdown.
    const activeProjects = projects.filter((project) => project.archived_at === null);

    // Update the selected project without changing the current page.
    function handleProjectChange(projectId: string) {
        // Copy existing parameters so other interface settings are preserved.
        setSearchParams((currentParams) => {
            const updatedParams = new URLSearchParams(currentParams);

            if (projectId === '') {
                // Remove project filtering when All Projects is selected.
                updatedParams.delete('projectId');
            } else {
                // Store the selected project's ID in the URL.
                updatedParams.set('projectId', projectId);
            }

            return updatedParams;
        });
    }

    return (
        <div className="project-switcher">
            {/* Connect the label to the dropdown for accessibility. */}
            <label htmlFor="project-switcher">Project</label>

            <select
                id="project-switcher"
                value={selectedProjectId}
                disabled={isLoading}
                onChange={(e) => handleProjectChange(e.target.value)}
                aria-label="Select a project"
            >
                {/* An empty value represents all available projects. */}
                <option value="">All Projects</option>

                {/* Display each active project as a selectable option. */}
                {activeProjects.map((project) => (
                    <option key={project.id} value={project.id}>
                        {project.name}
                    </option>
                ))}
            </select>
        </div>
    );
}

export default ProjectSwitcher;
