import Sidebar from "./sidebar/Sidebar"
import TopBar from "./topbar/TopBar"
import PageArea from "./page-area/PageArea"

// Combines the sidebar, top navigation bar and main page area.
function AppLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="app-layout">
            <Sidebar />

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