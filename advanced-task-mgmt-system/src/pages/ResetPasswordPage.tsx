import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { resetPassword } from '../api/authApi';
import AuthBrand from '../components/ui/AuthBrand';
import { useToast } from '../state/ToastContext';
import '../styles/auth.css';

function ResetPasswordPage() {
    // Store the new password and its confirmation.
    const [password, setPassword] = useState<string>('');
    const [confirmPassword, setConfirmPassword] = useState<string>('');

    // Store validation and request errors.
    const [errors, setErrors] = useState<string[]>([]);

    // Track whether the password update is processing.
    const [isLoading, setIsLoading] = useState<boolean>(false);

    const navigate = useNavigate();
    const { showToast } = useToast();

    // Validate the new password before updating it.
    function validateForm(): string[] {
        const validationErrors: string[] = [];

        if (password.trim() === '') {
            validationErrors.push('Password is required.');
        } else if (password.length < 6) {
            validationErrors.push('Password must be at least 6 characters long.');
        }

        if (confirmPassword.trim() === '') {
            validationErrors.push('Please confirm your password.');
        } else if (password !== confirmPassword) {
            validationErrors.push('Passwords do not match.');
        }

        return validationErrors;
    }

    // Handle the password reset form submission.
    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();

        const validationErrors = validateForm();
        setErrors(validationErrors);

        if (validationErrors.length > 0) return;

        setIsLoading(true);

        try {
            // Update the password using the active Supabase recovery session.
            await resetPassword(password);
            showToast('Password updated successfully.', 'success');

            // Return the user to the login page.
            setTimeout(() => navigate('/login'), 2000);
        } catch (error) {
            showToast(
                error instanceof Error ? error.message : 'Something went wrong. Please try again.',
                'error',
            );
        } finally {
            setIsLoading(false);
        }
    }

    // Clear password input fields when the page loads or is restored by the browser.
    useEffect(() => {
        function clearFields() {
            setPassword('');
            setConfirmPassword('');
            setErrors([]);
        }
        clearFields();
        window.addEventListener('pageshow', clearFields);
        return () => window.removeEventListener('pageshow', clearFields);
    }, []);

    return (
        <div className="auth-screen">
            <div className="reset-password-page">
                <AuthBrand />
                <h1>Reset Password</h1>
                <p>Enter and confirm your new password.</p>

                <form onSubmit={handleSubmit} autoComplete="off">
                    {/* New password input */}
                    <div className="form-group">
                        <label htmlFor="password">New Password</label>
                        <input
                            type="password"
                            id="password"
                            name="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Enter new password"
                            autoComplete="new-password"
                            required
                        />
                    </div>

                    {/* Confirm password input */}
                    <div className="form-group">
                        <label htmlFor="confirm-password">Confirm Password</label>
                        <input
                            type="password"
                            id="confirm-password"
                            name="confirm-password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Confirm new password"
                            autoComplete="new-password"
                            required
                        />
                    </div>

                    {/* Display error messages */}
                    {errors.length > 0 && (
                        <ul className="error-messages">
                            {errors.map((error, index) => (
                                <li key={index}>{error}</li>
                            ))}
                        </ul>
                    )}

                    {/* Submit the new password */}
                    <button type="submit" disabled={isLoading}>
                        {isLoading ? 'Updating...' : 'Update Password'}
                    </button>
                </form>

                <p>
                    <Link to="/login">Back to Login</Link>
                </p>
            </div>
        </div>
    );
}

export default ResetPasswordPage;
