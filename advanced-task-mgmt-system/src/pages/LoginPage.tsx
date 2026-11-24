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

// Error message for each field (a missing key means the field is valid).
type LoginFieldErrors = Partial<Record<'email' | 'password', string>>;

// Input id for each field, in the order they appear on screen.
const fieldIds: Record<keyof LoginFieldErrors, string> = {
    email: 'email',
    password: 'password',
};

export default function LoginPage() {
    // Store the email and password entered by the user.
    const [email, setEmail] = useState<string>('');
    const [password, setPassword] = useState<string>('');

    // Store validation or login error messages.
    const [errors, setErrors] = useState<LoginFieldErrors>({});

    // Track whether the login request is processing.
    const [isLoading, setIsLoading] = useState<boolean>(false);

    // Provides navigation after successful login.
    const navigate = useNavigate();

    // Access the login function from AuthContext.
    const { login } = useAuth();
    const { showToast } = useToast();

    // Check the form inputs before sending a login request.
    function validateForm(email: string, password: string): LoginFieldErrors {
        const validationErrors: LoginFieldErrors = {};

        // Make sure the email field is not empty.
        if (email.trim() === '') {
            validationErrors.email = 'This Field is Required';
        }
        // Check whether the email has a basic valid format.
        else if (!/^\S+@\S+\.\S+$/.test(email)) {
            validationErrors.email = 'Invalid email';
        }

        // Make sure the password field is not empty.
        if (password.trim() === '') {
            validationErrors.password = 'This Field is Required';
        }

        return validationErrors;
    }

    // Remove a field's error as soon as the user starts fixing it.
    function clearError(field: keyof LoginFieldErrors) {
        setErrors((prev) => {
            if (!prev[field]) return prev;
            const next = { ...prev };
            delete next[field];
            return next;
        });
    }

    // Handle the login form submission.
    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        // Prevent the browser from refreshing the page.
        e.preventDefault();

        // Validate the email and password before login.
        const validationErrors = validateForm(email, password);
        setErrors(validationErrors);

        // Stop if the form contains validation errors, and move focus to the
        // first invalid field so keyboard and screen-reader users land on it.
        const firstInvalid = (Object.keys(fieldIds) as (keyof LoginFieldErrors)[]).find(
            (field) => validationErrors[field],
        );
        if (firstInvalid) {
            document.getElementById(fieldIds[firstInvalid])?.focus();
            return;
        }

        setIsLoading(true);

        try {
            // Call the login function from AuthContext.
            await login(email.trim(), password);
            showToast('Login successful.', 'success');

            // Retrieve the authenticated user's saved startup preference.
            const {
                data: { user },
                error,
            } = await supabase.auth.getUser();
            if (error) throw error;
            const startupView = user?.user_metadata?.startup_view;

            // Empty the form so nothing is left behind if the user comes back.
            setEmail('');
            setPassword('');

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
            setErrors({});
        }
        clearFields();
        window.addEventListener('pageshow', clearFields);
        return () => window.removeEventListener('pageshow', clearFields);
    }, []);

    return (
        <main className="auth-screen">
            <div className="auth-card">
                <AuthBrand />
                <h1>Login</h1>

                {/* noValidate stops the browser's own popups so our messages show instead */}
                <form className="auth-form" onSubmit={handleSubmit} autoComplete="off" noValidate>
                    {/* Email input */}
                    <div className="form-group">
                        <label htmlFor="email">Email</label>
                        <input
                            type="email"
                            id="email"
                            name="email"
                            value={email}
                            onChange={(e) => {
                                setEmail(e.target.value);
                                clearError('email');
                            }}
                            autoComplete="off"
                            autoCapitalize="none"
                            spellCheck={false}
                            aria-invalid={!!errors.email}
                            aria-describedby={errors.email ? 'email-error' : undefined}
                        />
                        {errors.email && (
                            <span className="field-error" id="email-error" role="alert">
                                {errors.email}
                            </span>
                        )}
                    </div>

                    {/* Password input */}
                    <div className="form-group">
                        <label htmlFor="password">Password</label>
                        <input
                            type="password"
                            id="password"
                            name="password"
                            value={password}
                            onChange={(e) => {
                                setPassword(e.target.value);
                                clearError('password');
                            }}
                            autoComplete="new-password"
                            aria-invalid={!!errors.password}
                            aria-describedby={errors.password ? 'password-error' : undefined}
                        />
                        {errors.password && (
                            <span className="field-error" id="password-error" role="alert">
                                {errors.password}
                            </span>
                        )}
                    </div>

                    {/* Submit the login form */}
                    <button
                        type="submit"
                        className="auth-button"
                        disabled={isLoading}
                        aria-busy={isLoading}
                    >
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
        </main>
    );
}
