import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { forgotPassword } from '../api/authApi';
import AuthBrand from '../components/ui/AuthBrand';
import { useToast } from '../state/ToastContext';
import '../styles/auth.css';

function ForgotPasswordPage() {
    // Store the email entered by the user.
    const [email, setEmail] = useState<string>('');

    // Store validation and request error messages.
    const [errors, setErrors] = useState<string[]>([]);

    // Track whether the reset email is being sent.
    const [isLoading, setIsLoading] = useState<boolean>(false);

    const { showToast } = useToast();

    // Validate the email before sending a password reset request.
    function validateForm(email: string): string[] {
        const validationErrors: string[] = [];

        if (email.trim() === '') {
            validationErrors.push('Email is required.');
        } else if (!/^\S+@\S+\.\S+$/.test(email)) {
            validationErrors.push('Email is invalid.');
        }

        return validationErrors;
    }

    // Handle the forgot password form submission.
    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();

        const validationErrors = validateForm(email);
        setErrors(validationErrors);

        if (validationErrors.length > 0) return;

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
            setErrors([]);
        }
        clearFields();
        window.addEventListener('pageshow', clearFields);
        return () => window.removeEventListener('pageshow', clearFields);
    }, []);

    return (
        <div className="auth-screen">
            <div className="forgot-password-page">
                <AuthBrand />
                <h1>Forgot Password</h1>
                <p>Enter your email address to receive a password reset link.</p>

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

                    {/* Display error messages */}
                    {errors.length > 0 && (
                        <p className="error-messages">
                            {errors.map((error, index) => (
                                <li key={index}>{error}</li>
                            ))}
                        </p>
                    )}

                    {/* Submit the password reset request */}
                    <button type="submit" disabled={isLoading}>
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
        </div>
    );
}

export default ForgotPasswordPage;
