import Sidebar from "./sidebar/Sidebar"
import TopBar from "./topbar/TopBar"
import PageArea from "./page-area/PageArea"
import type { Project } from "../../types/project";

interface LayoutProps {
    projects: Project[];
    isLoading: boolean;
    children: React.ReactNode;
}

// Combines the sidebar, top navigation bar and main page area.
function AppLayout({ projects, isLoading, children }: LayoutProps) {
    return (
        <div className="app-layout">
            <Sidebar projects={projects} isLoading={isLoading} />

            <div className="app-content">
                <TopBar />
                <PageArea>
                    {children}
                </PageArea>
            </div>
        </div>
    )
}

export default AppLayout