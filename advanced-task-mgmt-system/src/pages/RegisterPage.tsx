import { useEffect, useState, type FormEvent } from 'react';
import { registerUser } from '../api/authApi.ts';
import AuthBrand from '../components/ui/AuthBrand';
import { useToast } from '../state/ToastContext';
import '../styles/auth.css';
import { Link } from 'react-router';

function RegisterPage() {
    // Store the registration form inputs.
    const [fullName, setFullName] = useState<string>('');
    const [email, setEmail] = useState<string>('');
    const [password, setPassword] = useState<string>('');
    const [passwordConfirmation, setPasswordConfirmation] = useState<string>('');

    // Store validation or registration error messages.
    const [errors, setErrors] = useState<string[]>([]);

    // Track whether the registration request is processing.
    const [isLoading, setIsLoading] = useState<boolean>(false);

    const { showToast } = useToast();

    // Check the registration inputs before creating an account.
    function validateForm(
        fullName: string,
        email: string,
        password: string,
        passwordConfirmation: string,
    ): string[] {
        const validationErrors: string[] = [];

        // Make sure the full name field is not empty.
        if (fullName.trim() === '') {
            validationErrors.push('Name is required.');
        }

        // Check whether the email has a valid format.
        if (email.trim() === '') {
            validationErrors.push('Email is required.');
        } else if (!/^\S+@\S+\.\S+$/.test(email)) {
            validationErrors.push('Email is invalid.');
        }

        // Check that the password is provided and meets the minimum length.
        if (password.trim() === '') {
            validationErrors.push('Password is required.');
        } else if (password.length < 6) {
            validationErrors.push('Password must be at least 6 characters long.');
        }

        // Make sure the confirmation password matches the original password.
        if (passwordConfirmation.trim() === '') {
            validationErrors.push('Please confirm your password.');
        } else if (password !== passwordConfirmation) {
            validationErrors.push('Passwords do not match.');
        }

        return validationErrors;
    }

    // Handle the registration form submission.
    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        // Prevent the browser from refreshing the page.
        e.preventDefault();

        // Validate all registration inputs before creating an account.
        const validationErrors = validateForm(fullName, email, password, passwordConfirmation);
        setErrors(validationErrors);

        // Stop registration if the form contains validation errors.
        if (validationErrors.length > 0) return;

        setIsLoading(true);
        setErrors([]);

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
            setErrors([]);
        }
        clearFields();
        window.addEventListener('pageshow', clearFields);
        return () => window.removeEventListener('pageshow', clearFields);
    }, []);

    return (
        <div className="auth-screen">
            <div className="register-page">
                <AuthBrand />
                <h1>Registration</h1>

                <form onSubmit={handleSubmit} autoComplete="off">
                    {/* Full name input */}
                    <label htmlFor="full-name">
                        Name
                        <input
                            type="text"
                            id="full-name"
                            name="full-name"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            autoComplete="off"
                        />
                    </label>
                    <br />

                    {/* Email input */}
                    <label htmlFor="email">
                        Email
                        <input
                            type="email"
                            id="email"
                            name="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            autoComplete="off"
                        />
                    </label>
                    <br />

                    {/* Password input */}
                    <label htmlFor="password">
                        Password
                        <input
                            type="password"
                            id="password"
                            name="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            autoComplete="new-password"
                        />
                    </label>
                    <br />

                    {/* Password confirmation input */}
                    <label htmlFor="password-confirmation">
                        Confirm Password
                        <input
                            type="password"
                            id="password-confirmation"
                            name="password-confirmation"
                            value={passwordConfirmation}
                            onChange={(e) => setPasswordConfirmation(e.target.value)}
                            autoComplete="new-password"
                        />
                    </label>
                    <br />

                    {/* Submit the registration form */}
                    <button type="submit" disabled={isLoading}>
                        {isLoading ? 'Registering...' : 'Register'}
                    </button>

                    {/* Display validation errors */}
                    {errors.length > 0 && (
                        <ul className="error-messages">
                            {errors.map((error, index) => (
                                <li key={index}>{error}</li>
                            ))}
                        </ul>
                    )}

                    {/* Return to the login page */}
                    <div className="auth-links">
                        <p>
                            Already have an account? <Link to="/login">Back to Login</Link>
                        </p>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default RegisterPage;
