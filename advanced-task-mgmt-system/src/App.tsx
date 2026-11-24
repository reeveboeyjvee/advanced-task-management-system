import { ThemeProvider } from './state/ThemeContext';
import { Routes, Route, Navigate, Link } from 'react-router';
import './styles/App.css';
import AppLayout from './components/layout/AppLayout';
import { AuthProvider } from './state/AuthContext';
import { useAuth } from './hooks/useAuth';
import { ToastProvider } from './state/ToastContext';
import { StateProvider } from './state/StateContext';
import CommandPalette from './components/overlays/CommandPalette';

// Import Pages
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import ProjectPage from './pages/ProjectPage';
import ListPage from './pages/ListPage';
import DashboardPage from './pages/DashboardPage';
import BoardPage from './pages/BoardPage';
import CalendarPage from './pages/CalendarPage';
import TimelinePage from './pages/TimelinePage';
import ImportExportPage from './pages/ImportExportPage';
import AuditHistoryPage from './pages/AuditHistoryPage';
import TeamsPage from './pages/TeamsPage';
import SettingsPage from './pages/SettingsPage';

// Protect application pages from users who are not logged in.
function ProtectedRoute({ children }: { children: React.ReactNode }) {
    // Get the current authentication status.
    const { user, isLoading } = useAuth();

    // Wait until Supabase finishes checking the existing session.
    if (isLoading) return <p role="status">Loading...</p>;

    // Redirect unauthenticated users to the Login page.
    if (!user) return <Navigate to="/login" replace />;

    // Allow authenticated users to access the requested page.
    return <div>{children}</div>;
}

// Not Found page component.
function NotFound() {
    return (
        <>
            <h1>Page not found</h1>
            <p>
                The page you are looking for does not exist.{' '}
                <Link to="/">Go to Dashboard</Link>
            </p>
        </>
    );
}
// Keep the main application pages inside the existing layout.
function MainApp() {
    return (
        <ProtectedRoute>
            <AppLayout>
                <Routes>
                    <Route path="/import-export" element={<ImportExportPage />} />
                    <Route path="/" element={<DashboardPage />} />
                    <Route path="/tasks" element={<ListPage />} />
                    <Route path="/board" element={<BoardPage />} />
                    <Route path="/calendar" element={<CalendarPage />} />
                    <Route path="/timeline" element={<TimelinePage />} />
                    <Route path="/projects" element={<ProjectPage />} />
                    <Route path="/team" element={<TeamsPage />} />
                    <Route path="/history" element={<AuditHistoryPage />} />\
                    <Route path="/settings" element={<SettingsPage />} />
                    <Route path="*" element={<NotFound />} />
                </Routes>
                <CommandPalette />
            </AppLayout>
        </ProtectedRoute>
    );
}

// Main application component.
function App() {
    return (
        <AuthProvider>
            <ToastProvider>
                <ThemeProvider>
                    <StateProvider>
                        <Routes>
                            {/* Authentication pages remain accessible without login. */}
                            <Route path="/login" element={<LoginPage />} />
                            <Route path="/register" element={<RegisterPage />} />
                            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                            <Route path="/reset-password" element={<ResetPasswordPage />} />

                            {/* Require authentication for main application pages. */}
                            <Route path="/*" element={<MainApp />} />
                        </Routes>
                    </StateProvider>
                </ThemeProvider>
            </ToastProvider>
        </AuthProvider>
    );
}

export default App;
