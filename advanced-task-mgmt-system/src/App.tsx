import { ThemeProvider } from './state/ThemeContext';
import { Routes, Route, Navigate } from 'react-router';
import './styles/App.css';
import AppLayout from './components/layout/AppLayout';
import { AuthProvider } from './state/AuthContext';
import { useAuth } from './hooks/useAuth';
import { ToastProvider } from './state/ToastContext';
import { StateProvider } from './state/StateContext';

// Import Pages
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import ProjectPage from './pages/ProjectPage';
import ListPage from './pages/ListPage';
import { useAppState } from './state/StateContext';
import DashboardPage from './pages/DashboardPage';
import BoardPage from './pages/BoardPage';

// Protect application pages from users who are not logged in.
function ProtectedRoute({ children }: { children: React.ReactNode }) {
    // Get the current authentication status.
    const { user, isLoading } = useAuth();

    // Wait until Supabase finishes checking the existing session.
    if (isLoading) return <p>Loading...</p>;

    // Redirect unauthenticated users to the Login page.
    if (!user) return <Navigate to="/login" replace />;

    // Allow authenticated users to access the requested page.
    return <div>{children}</div>;
}

// Temporary Dashboard page component.
function Calendar() {
    return <h1>Calendar</h1>;
}

function Timeline() {
    return <h1>Timeline</h1>;
}

function Team() {
    return <h1>Team</h1>;
}

function NotFound() {
    return <h1>404 - Page Not Found</h1>;
}

// Keep the main application pages inside the existing layout.
function MainApp() {
    const { projects, isLoading } = useAppState();

    return (
        <ProtectedRoute>
            <AppLayout projects={projects} isLoading={isLoading}>
                <Routes>
                    <Route path="/" element={<DashboardPage />} />
                    <Route path="/tasks" element={<ListPage />} />
                    <Route path="/board" element={<BoardPage />} />
                    <Route path="/calendar" element={<Calendar />} />
                    <Route path="/timeline" element={<Timeline />} />
                    <Route path="/projects" element={<ProjectPage />} />
                    <Route path="/team" element={<Team />} />
                    <Route path="*" element={<NotFound />} />
                </Routes>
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
