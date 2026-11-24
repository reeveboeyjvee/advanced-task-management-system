import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { resetPassword } from '../api/authApi';
import AuthBrand from '../components/ui/AuthBrand';
import { useToast } from '../state/ToastContext';
import '../styles/auth.css';

// Error message for each field (a missing key means the field is valid).
type ResetPasswordFieldErrors = Partial<Record<'password' | 'confirmPassword', string>>;

// Input id for each field, in the order they appear on screen.
const fieldIds: Record<keyof ResetPasswordFieldErrors, string> = {
    password: 'password',
    confirmPassword: 'confirm-password',
};

export default function ResetPasswordPage() {
    // Store the new password and its confirmation.
    const [password, setPassword] = useState<string>('');
    const [confirmPassword, setConfirmPassword] = useState<string>('');

    // Store validation and request errors.
    const [errors, setErrors] = useState<ResetPasswordFieldErrors>({});

    // Track whether the password update is processing.
    const [isLoading, setIsLoading] = useState<boolean>(false);

    const navigate = useNavigate();
    const { showToast } = useToast();

    // Validate the new password before updating it.
    function validateForm(): ResetPasswordFieldErrors {
        const validationErrors: ResetPasswordFieldErrors = {};

        if (password.trim() === '') {
            validationErrors.password = 'This Field is Required ';
        } else if (password.length < 6) {
            validationErrors.password = 'Must be at least 6 characters';
        }

        if (confirmPassword.trim() === '') {
            validationErrors.confirmPassword = 'Please confirm';
        } else if (password !== confirmPassword) {
            validationErrors.confirmPassword = 'Passwords do not match';
        }

        return validationErrors;
    }

    // Remove a field's error as soon as the user starts fixing it.
    function clearError(field: keyof ResetPasswordFieldErrors) {
        setErrors((prev) => {
            if (!prev[field]) return prev;
            const next = { ...prev };
            delete next[field];
            return next;
        });
    }

    // Handle the password reset form submission.
    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();

        const validationErrors = validateForm();
        setErrors(validationErrors);

        // Stop if invalid, and move focus to the first invalid field.
        const firstInvalid = (Object.keys(fieldIds) as (keyof ResetPasswordFieldErrors)[]).find(
            (field) => validationErrors[field],
        );
        if (firstInvalid) {
            document.getElementById(fieldIds[firstInvalid])?.focus();
            return;
        }

        setIsLoading(true);

        try {
            // Update the password using the active Supabase recovery session.
            await resetPassword(password);
            showToast('Password updated successfully.', 'success');

            // Empty the form, then go straight back to the login page.
            setPassword('');
            setConfirmPassword('');
            navigate('/login', { replace: true });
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
                <h1>Reset Password</h1>
                <p className="auth-description">Enter and confirm your new password.</p>

                {/* noValidate stops the browser's own popups so our messages show instead */}
                <form className="auth-form" onSubmit={handleSubmit} autoComplete="off" noValidate>
                    {/* New password input */}
                    <div className="form-group">
                        <label htmlFor="password">New Password</label>
                        <input
                            type="password"
                            id="password"
                            name="password"
                            value={password}
                            onChange={(e) => {
                                setPassword(e.target.value);
                                clearError('password');
                            }}
                            placeholder="Enter new password"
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

                    {/* Confirm password input */}
                    <div className="form-group">
                        <label htmlFor="confirm-password">Confirm Password</label>
                        <input
                            type="password"
                            id="confirm-password"
                            name="confirm-password"
                            value={confirmPassword}
                            onChange={(e) => {
                                setConfirmPassword(e.target.value);
                                clearError('confirmPassword');
                            }}
                            placeholder="Confirm new password"
                            autoComplete="new-password"
                            aria-invalid={!!errors.confirmPassword}
                            aria-describedby={
                                errors.confirmPassword ? 'confirm-password-error' : undefined
                            }
                        />
                        {errors.confirmPassword && (
                            <span className="field-error" id="confirm-password-error" role="alert">
                                {errors.confirmPassword}
                            </span>
                        )}
                    </div>

                    {/* Submit the new password */}
                    <button
                        type="submit"
                        className="auth-button"
                        disabled={isLoading}
                        aria-busy={isLoading}
                    >
                        {isLoading ? 'Updating...' : 'Update Password'}
                    </button>
                </form>
            </div>
        </main>
    );
}
