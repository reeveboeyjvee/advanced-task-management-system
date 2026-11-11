import { useState } from 'react';
import Sidebar from './sidebar/Sidebar';
import TopBar from './topbar/TopBar';
import PageArea from './page-area/PageArea';
import TaskDialog from '../tasks/TaskDialog';
import type { Project } from '../../types/project';

interface LayoutProps {
    projects: Project[];
    isLoading: boolean;
    children: React.ReactNode;
}

// Combines the sidebar, top navigation bar and main page area.
function AppLayout({ projects, isLoading, children }: LayoutProps) {
    const [isTaskDialogOpen, setIsTaskDialogOpen] = useState(false);

    function handleCreateTask() {
        setIsTaskDialogOpen(true);
    }

    function handleCloseTaskDialog() {
        setIsTaskDialogOpen(false);
    }

    return (
        <div className="app-layout">
            <Sidebar projects={projects} isLoading={isLoading} />

            <div className="app-content">
                <TopBar onCreateTask={handleCreateTask} />
                <PageArea>{children}</PageArea>
            </div>

            {isTaskDialogOpen && (
                <TaskDialog task={null} initialProjectId={null} onClose={handleCloseTaskDialog} />
            )}
        </div>
    );
}

export default AppLayout;
