import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { forgotPassword } from '../api/authApi';
import AuthBrand from '../components/ui/AuthBrand';
import { useToast } from '../state/ToastContext';
import '../styles/auth.css';

// Error message for each field (a missing key means the field is valid).
type ForgotPasswordFieldErrors = Partial<Record<'email', string>>;

export default function ForgotPasswordPage() {
    // Store the email entered by the user.
    const [email, setEmail] = useState<string>('');

    // Store validation and request error messages.
    const [errors, setErrors] = useState<ForgotPasswordFieldErrors>({});

    // Track whether the reset email is being sent.
    const [isLoading, setIsLoading] = useState<boolean>(false);

    const { showToast } = useToast();

    // Validate the email before sending a password reset request.
    function validateForm(email: string): ForgotPasswordFieldErrors {
        const validationErrors: ForgotPasswordFieldErrors = {};

        if (email.trim() === '') {
            validationErrors.email = 'This Field is Required';
        } else if (!/^\S+@\S+\.\S+$/.test(email)) {
            validationErrors.email = 'Invalid email';
        }

        return validationErrors;
    }

    // Remove a field's error as soon as the user starts fixing it.
    function clearError(field: keyof ForgotPasswordFieldErrors) {
        setErrors((prev) => {
            if (!prev[field]) return prev;
            const next = { ...prev };
            delete next[field];
            return next;
        });
    }

    // Handle the forgot password form submission.
    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();

        const validationErrors = validateForm(email);
        setErrors(validationErrors);

        // Stop if invalid, and move focus to the email field.
        if (validationErrors.email) {
            document.getElementById('email')?.focus();
            return;
        }

        setIsLoading(true);

        try {
            // Ask Supabase to send a password reset email.
            await forgotPassword(email.trim());
            showToast('Password reset email sent. Please check your inbox.', 'success');
        } catch (error) {
            showToast(
                error instanceof Error ? error.message : 'Something went wrong. Please try again.',
                'error',
            );
        } finally {
            setIsLoading(false);
        }
    }

    // Clear email input field when the page loads or is restored by the browser.
    useEffect(() => {
        function clearFields() {
            setEmail('');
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
                <h1>Forgot Password</h1>
                <p className="auth-description">
                    Enter your email address to receive a password reset link.
                </p>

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

                    {/* Submit the password reset request */}
                    <button
                        type="submit"
                        className="auth-button"
                        disabled={isLoading}
                        aria-busy={isLoading}
                    >
                        {isLoading ? 'Sending...' : 'Send Reset Link'}
                    </button>
                </form>

                {/* Return to the login page */}
                <div className="auth-links">
                    <p>
                        <Link to="/login">Back to Login</Link>
                    </p>
                </div>
            </div>
        </main>
    );
}
