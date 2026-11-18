import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '../hooks/useAuth';
import AuthBrand from '../components/ui/AuthBrand';
import { useToast } from '../state/ToastContext';
import { supabase } from '../api/supabase';
import '../styles/auth.css';

// Map startup page preferences to their application routes.
const startupViewRoutes: Record<string, string> = {
    dashboard: '/',
    list: '/tasks',
    board: '/board',
    calendar: '/calendar',
    timeline: '/timeline',
    projects: '/projects',
    team: '/team',
    'audit-history': '/history',
};

export default function LoginPage() {
    // Store the email and password entered by the user.
    const [email, setEmail] = useState<string>('');
    const [password, setPassword] = useState<string>('');

    // Store validation or login error messages.
    const [errors, setErrors] = useState<string[]>([]);

    // Track whether the login request is processing.
    const [isLoading, setIsLoading] = useState<boolean>(false);

    // Provides navigation after successful login.
    const navigate = useNavigate();

    // Access the login function from AuthContext.
    const { login } = useAuth();
    const { showToast } = useToast();

    // Check the form inputs before sending a login request.
    function validateForm(email: string, password: string): string[] {
        const validationErrors: string[] = [];

        // Make sure the email field is not empty.
        if (email.trim() === '') {
            validationErrors.push('Email is required.');
        }
        // Check whether the email has a basic valid format.
        else if (!/^\S+@\S+\.\S+$/.test(email)) {
            validationErrors.push('Email is invalid.');
        }

        // Make sure the password field is not empty.
        if (password.trim() === '') {
            validationErrors.push('Password is required.');
        }

        return validationErrors;
    }

    // Handle the login form submission.
    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        // Prevent the browser from refreshing the page.
        e.preventDefault();

        // Validate the email and password before login.
        const validationErrors = validateForm(email, password);
        setErrors(validationErrors);

        // Stop if the form contains validation errors.
        if (validationErrors.length > 0) return;

        setIsLoading(true);
        setErrors([]);

        try {
            // Call the login function from AuthContext.
            await login(email.trim(), password);
            showToast('Login successful.', 'success');

            // Retrieve the authenticated user's saved startup preference.
            const { data: { user }, error } = await supabase.auth.getUser();
            if (error) throw error;
            const startupView = user?.user_metadata?.startup_view;

            // Redirect the user to their preferred startup page.
            navigate(startupViewRoutes[startupView] ?? '/', { replace: true });
        } catch (error) {
            showToast(
                error instanceof Error ? error.message : 'Something went wrong. Please try again.',
                'error',
            );
        } finally {
            // Re-enable the login button after the request finishes.
            setIsLoading(false);
        }
    }

    // Clear login fields when the page loads or is restored by the browser.
    useEffect(() => {
        function clearFields() {
            setEmail('');
            setPassword('');
            setErrors([]);
        }
        clearFields();
        window.addEventListener('pageshow', clearFields);
        return () => window.removeEventListener('pageshow', clearFields);
    }, []);

    return (
        <div className="auth-screen">
            <div className="login-page">
                <AuthBrand />
                <h1>Login</h1>

                <form onSubmit={handleSubmit} autoComplete="off">
                    {/* Email input */}
                    <div className="form-group">
                        <label htmlFor="email">Email</label>
                        <input
                            type="email"
                            id="email"
                            name="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            autoComplete="off"
                        />
                    </div>

                    {/* Password input */}
                    <div className="form-group">
                        <label htmlFor="password">Password</label>
                        <input
                            type="password"
                            id="password"
                            name="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            autoComplete="new-password"
                        />
                    </div>

                    {/* Display login errors */}
                    {errors.length > 0 && (
                        <ul className="error-messages">
                            {errors.map((error, index) => (
                                <li key={index}>{error}</li>
                            ))}
                        </ul>
                    )}

                    {/* Submit the login form */}
                    <button type="submit" disabled={isLoading}>
                        {isLoading ? 'Logging in...' : 'Login'}
                    </button>
                </form>

                <div className="auth-links">
                    <p>
                        Don't have an account? <Link to="/register">Register</Link>
                    </p>
                    <p>
                        <Link to="/forgot-password">Forgot Password?</Link>
                    </p>
                </div>
            </div>
        </div>
    )
}