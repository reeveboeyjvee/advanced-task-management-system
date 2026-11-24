import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { registerUser } from '../api/authApi.ts';
import AuthBrand from '../components/ui/AuthBrand';
import { useToast } from '../state/ToastContext';
import '../styles/auth.css';

// Error message for each field (a missing key means the field is valid).
type RegisterFieldErrors = Partial<
    Record<'fullName' | 'email' | 'password' | 'passwordConfirmation', string>
>;

// Input id for each field, in the order they appear on screen.
const fieldIds: Record<keyof RegisterFieldErrors, string> = {
    fullName: 'full-name',
    email: 'email',
    password: 'password',
    passwordConfirmation: 'password-confirmation',
};

export default function RegisterPage() {
    // Store the registration form inputs.
    const [fullName, setFullName] = useState<string>('');
    const [email, setEmail] = useState<string>('');
    const [password, setPassword] = useState<string>('');
    const [passwordConfirmation, setPasswordConfirmation] = useState<string>('');

    // Store one error message per field.
    const [errors, setErrors] = useState<RegisterFieldErrors>({});
    const [isLoading, setIsLoading] = useState<boolean>(false);

    const { showToast } = useToast();

    // Check the registration inputs before creating an account.
    function validateForm(
        fullName: string,
        email: string,
        password: string,
        passwordConfirmation: string,
    ): RegisterFieldErrors {
        const validationErrors: RegisterFieldErrors = {};

        // Make sure the full name field is not empty.
        if (fullName.trim() === '') {
            validationErrors.fullName = 'This Field is Required';
        }

        // Check whether the email has a valid format.
        if (email.trim() === '') {
            validationErrors.email = 'This Field is Required';
        } else if (!/^\S+@\S+\.\S+$/.test(email)) {
            validationErrors.email = 'Invalid email';
        }

        // Check that the password is provided and meets the minimum length.
        if (password.trim() === '') {
            validationErrors.password = 'This Field is Required';
        } else if (password.length < 6) {
            validationErrors.password = 'Must be at least 6 characters';
        }

        // Make sure the confirmation password matches the original password.
        if (passwordConfirmation.trim() === '') {
            validationErrors.passwordConfirmation = 'Please confirm';
        } else if (password !== passwordConfirmation) {
            validationErrors.passwordConfirmation = 'Passwords do not match';
        }

        return validationErrors;
    }

    // Remove a field's error as soon as the user starts fixing it.
    function clearError(field: keyof RegisterFieldErrors) {
        setErrors((prev) => {
            if (!prev[field]) return prev;
            const next = { ...prev };
            delete next[field];
            return next;
        });
    }

    // Handle the registration form submission.
    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        // Prevent the browser from refreshing the page.
        e.preventDefault();

        // Validate all registration inputs before creating an account.
        const validationErrors = validateForm(fullName, email, password, passwordConfirmation);
        setErrors(validationErrors);

        // Stop registration if the form contains validation errors, and move
        // focus to the first invalid field.
        const firstInvalid = (Object.keys(fieldIds) as (keyof RegisterFieldErrors)[]).find(
            (field) => validationErrors[field],
        );
        if (firstInvalid) {
            document.getElementById(fieldIds[firstInvalid])?.focus();
            return;
        }

        setIsLoading(true);

        try {
            // Call the registration function to create a new user account.
            await registerUser(fullName.trim(), email.trim(), password);

            showToast(
                'Registration successful! Please check your email to confirm your account.',
                'success',
            );
        } catch (error) {
            showToast(
                error instanceof Error ? error.message : 'Something went wrong. Please try again.',
                'error',
            );
        } finally {
            // Re-enable the registration button after the request finishes.
            setIsLoading(false);
        }
    }

    // Clear registration input fields when the page loads or is restored by the browser.
    useEffect(() => {
        function clearFields() {
            setFullName('');
            setEmail('');
            setPassword('');
            setPasswordConfirmation('');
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
                <h1>Registration</h1>

                {/* noValidate stops the browser's own popups so our messages show instead */}
                <form className="auth-form" onSubmit={handleSubmit} autoComplete="off" noValidate>
                    {/* Full name input */}
                    <div className="form-group">
                        <label htmlFor="full-name">Name</label>
                        <input
                            type="text"
                            id="full-name"
                            name="full-name"
                            value={fullName}
                            onChange={(e) => {
                                setFullName(e.target.value);
                                clearError('fullName');
                            }}
                            autoComplete="off"
                            aria-invalid={!!errors.fullName}
                            aria-describedby={errors.fullName ? 'full-name-error' : undefined}
                        />
                        {errors.fullName && (
                            <span className="field-error" id="full-name-error" role="alert">
                                {errors.fullName}
                            </span>
                        )}
                    </div>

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

                    {/* Password confirmation input */}
                    <div className="form-group">
                        <label htmlFor="password-confirmation">Confirm Password</label>
                        <input
                            type="password"
                            id="password-confirmation"
                            name="password-confirmation"
                            value={passwordConfirmation}
                            onChange={(e) => {
                                setPasswordConfirmation(e.target.value);
                                clearError('passwordConfirmation');
                            }}
                            autoComplete="new-password"
                            aria-invalid={!!errors.passwordConfirmation}
                            aria-describedby={
                                errors.passwordConfirmation
                                    ? 'password-confirmation-error'
                                    : undefined
                            }
                        />
                        {errors.passwordConfirmation && (
                            <span
                                className="field-error"
                                id="password-confirmation-error"
                                role="alert"
                            >
                                {errors.passwordConfirmation}
                            </span>
                        )}
                    </div>

                    {/* Submit the registration form */}
                    <button
                        type="submit"
                        className="auth-button"
                        disabled={isLoading}
                        aria-busy={isLoading}
                    >
                        {isLoading ? 'Registering...' : 'Register'}
                    </button>
                </form>

                {/* Return to the login page */}
                <div className="auth-links">
                    <p>
                        Already have an account? <Link to="/login">Back to Login</Link>
                    </p>
                </div>
            </div>
        </main>
    );
}
