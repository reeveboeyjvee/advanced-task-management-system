import { useEffect, useState } from 'react';
import { useProfileState } from '../state/StateContext';
import { useTheme } from '../state/ThemeContext';
import { useToast } from '../state/ToastContext';
import { useAuth } from '../hooks/useAuth';
import { requestEmailChange, changeUserPassword, deleteUserAccount, updateStartupView } from '../api/userApi';
import '../styles/SettingsPage.css';

function isValidHex(value: string): boolean {
    return /^#[0-9A-Fa-f]{6}$/.test(value);
}

function isValidEmail(value: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function getAvatarTextColor(hex: string): string {
    const red = parseInt(hex.slice(1, 3), 16);
    const green = parseInt(hex.slice(3, 5), 16);
    const blue = parseInt(hex.slice(5, 7), 16);
    const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
    return luminance > 0.55 ? '#17181d' : '#ffffff';
}

function getInitials(name: string): string {
    return name
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join('') || '?';
}

// Define the available pages users can open when starting the application.
const startupViewOptions = [
    { value: 'dashboard', label: 'Dashboard' },
    { value: 'list', label: 'List' },
    { value: 'board', label: 'Board' },
    { value: 'calendar', label: 'Calendar' },
    { value: 'timeline', label: 'Timeline' },
    { value: 'projects', label: 'Projects' },
    { value: 'team', label: 'Team' },
    { value: 'audit-history', label: 'Audit History' },
];

export default function SettingsPage() {
    const { profile, updateProfile, avatarColor, setAvatarColor, avatarColorSaveStatus } = useProfileState();
    const { theme, setTheme, themeSaveStatus } = useTheme();
    const { showToast } = useToast();
    const { user } = useAuth();

    const [displayName, setDisplayName] = useState('');
    const [email, setEmail] = useState('');
    const [hexInput, setHexInput] = useState(avatarColor);

    const [isSavingProfile, setIsSavingProfile] = useState(false);
    const [pendingEmail, setPendingEmail] = useState<string | null>(null);

    const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [isChangingPassword, setIsChangingPassword] = useState(false);

    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [isDeletingAccount, setIsDeletingAccount] = useState(false);

    const [startupView, setStartupView] = useState('dashboard');
    const [isSavingStartupView, setIsSavingStartupView] = useState(false);
    const [startupViewSaveStatus, setStartupViewSaveStatus] =
        useState<'idle' | 'saved' | 'error'>('idle');

    // Load the current user's profile information.
    useEffect(() => {
        if (profile) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setDisplayName(profile.name);
            setEmail(profile.email);
        }
    }, [profile]);

    // Load the user's preferred startup page from Auth metadata.
    useEffect(() => {
        if (user) {
            const savedView = user.user_metadata?.startup_view;

            // eslint-disable-next-line react-hooks/set-state-in-effect
            setStartupView(
                typeof savedView === 'string' &&
                startupViewOptions.some((option) => option.value === savedView) ? savedView : 'dashboard'
            );
        }
    }, [user]);

    // Keep the HEX input in sync with the shared avatar colour.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setHexInput(avatarColor);
    }, [avatarColor]);

    function handleHexChange(value: string) {
        setHexInput(value);

        if (isValidHex(value)) {
            setAvatarColor(value);
        }
    }

    function handleColorChange(value: string) {
        setAvatarColor(value);
        setHexInput(value);
    }

    async function handleSaveProfile() {
        const trimmedName = displayName.trim();
        const trimmedEmail = email.trim();

        if (!trimmedName) {
            showToast('Name is required.', 'error');
            return;
        }

        if (!isValidEmail(trimmedEmail)) {
            showToast('Please enter a valid email address.', 'error');
            return;
        }

        if (isSavingProfile) return;

        const emailChanged =
            trimmedEmail.toLowerCase() !== profile?.email.toLowerCase();

        if (emailChanged && pendingEmail) {
            showToast(
                'An email confirmation is already pending. Complete that request before requesting another change.',
                'error'
            );
            return;
        }

        setIsSavingProfile(true);

        try {
            await updateProfile(trimmedName);
        } catch (error) {
            console.error('Unable to update profile:', error);
            showToast('Unable to save your profile.', 'error');
            setIsSavingProfile(false);
            return;
        }

        if (emailChanged) {
            try {
                await requestEmailChange(trimmedEmail);
                setPendingEmail(trimmedEmail);
                showToast('Name saved. Please confirm your new email address.','success');
            } catch (error) {
                console.error('Unable to request email change:', error);

                const errorMessage = error instanceof Error ? error.message.toLowerCase() : '';

                if (errorMessage.includes('rate limit')) {
                    showToast('Too many email requests. Please wait before trying again.','error');
                } else {
                    showToast('Name saved, but the email change request failed.','error');
                }
            }
        } else {
            showToast('Profile updated successfully.', 'success');
        }

        setIsSavingProfile(false);
    }

    function closePasswordDialog() {
        if (isChangingPassword) return;
        setIsPasswordDialogOpen(false);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
    }

    async function handleChangePassword() {
        if (!currentPassword || !newPassword || !confirmPassword) {
            showToast('Please complete all password fields.', 'error');
            return;
        }

        if (newPassword.length < 8) {
            showToast('New password must be at least 8 characters.', 'error');
            return;
        }

        if (newPassword !== confirmPassword) {
            showToast('New passwords do not match.', 'error');
            return;
        }

        if (currentPassword === newPassword) {
            showToast('New password must be different from your current password.', 'error');
            return;
        }

        if (isChangingPassword) return;

        setIsChangingPassword(true);

        try {
            await changeUserPassword(currentPassword, newPassword);
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
            setIsPasswordDialogOpen(false);
            showToast('Password updated successfully.', 'success');
        } catch (error) {
            console.error('Unable to change password:', error);
            showToast(error instanceof Error ? error.message : 'Unable to update your password.','error');
        } finally {
            setIsChangingPassword(false);
        }
    }

    function closeDeleteDialog() {
        if (isDeletingAccount) return;
        setIsDeleteDialogOpen(false);
    }

    async function handleDeleteAccount() {
        if (isDeletingAccount) return;
        setIsDeletingAccount(true);

        try {
            await deleteUserAccount();
            window.location.assign('/login');
        } catch (error) {
            console.error('Unable to delete account:', error);
            showToast(error instanceof Error ? error.message : 'Unable to delete your account.','error');
            setIsDeletingAccount(false);
        }
    }

    // Save the selected startup page to Supabase Auth metadata.
    async function handleStartupViewChange(value: string) {
        if (isSavingStartupView) return;

        setStartupView(value);
        setIsSavingStartupView(true);
        setStartupViewSaveStatus('idle');

        try {
            await updateStartupView(value);
            setStartupViewSaveStatus('saved');
        } catch (error) {
            console.error('Unable to save startup page:', error);
            setStartupViewSaveStatus('error');
            showToast('Unable to save startup page preference.', 'error');
        } finally {
            setIsSavingStartupView(false);
        }
    }

    return (
        <main className="settings-page">
            <header className="settings-header">
                <h1>Settings</h1>
            </header>

            <div className="settings-grid">
                {/* Profile Settings Card */}
                <section
                    className="settings-card profile-card"
                    aria-labelledby="profile-settings-heading"
                >
                    <div className="settings-card-header">
                        <h2 id="profile-settings-heading">Profile Settings</h2>
                    </div>

                    <div className="profile-form">
                        {/* Avatar Preview */}
                        <div className="profile-avatar-section">
                            <div
                                className="profile-avatar"
                                style={{
                                    backgroundColor: avatarColor,
                                    color: getAvatarTextColor(avatarColor)
                                }}
                                role="img"
                                aria-label="Profile avatar preview"
                            >
                                {getInitials(displayName)}
                            </div>
                            <div className="profile-avatar-description">
                                <span>Profile picture</span>
                                <p>Preview of your profile avatar.</p>
                            </div>
                        </div>

                        {/* Display Name */}
                        <div className="profile-field">
                            <label htmlFor="display-name">
                                Name <span aria-hidden="true">*</span>
                            </label>
                            <input
                                id="display-name"
                                type="text"
                                autoComplete="name"
                                value={displayName}
                                onChange={(e) => setDisplayName(e.target.value)}
                                required
                            />
                        </div>

                        {/* Email Address */}
                        <div className="profile-field">
                            <label htmlFor="email-address">
                                Email <span aria-hidden="true">*</span>
                            </label>
                            <input
                                id="email-address"
                                type="email"
                                autoComplete="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                required
                            />
                            <span className="field-help">
                                Changing your email requires confirmation through Supabase.
                            </span>
                        </div>

                        {/* Avatar Colour */}
                        <div className="profile-field">
                            <label htmlFor="avatar-color-hex">
                                Avatar Colour
                            </label>
                            <div className="avatar-color-controls">
                                <input
                                    id="avatar-color-picker"
                                    className="avatar-color-picker"
                                    type="color"
                                    value={avatarColor}
                                    onChange={(e) =>
                                        handleColorChange(e.target.value)
                                    }
                                    aria-label="Choose avatar colour"
                                />
                                <input
                                    id="avatar-color-hex"
                                    className="avatar-hex-input"
                                    type="text"
                                    value={hexInput}
                                    onChange={(e) =>
                                        handleHexChange(e.target.value)
                                    }
                                    placeholder="#808080"
                                    maxLength={7}
                                    spellCheck={false}
                                    aria-invalid={
                                        hexInput.length > 0 &&
                                        !isValidHex(hexInput)
                                    }
                                    aria-describedby="avatar-color-help"
                                />
                            </div>
                            <span id="avatar-color-help" className="field-help">
                                Choose a colour or enter a HEX value, such as
                                #808080.
                            </span>
                            {avatarColorSaveStatus === 'saving' && (
                                <span className="field-help">Saving avatar colour...</span>
                            )}
                            {avatarColorSaveStatus === 'saved' && (
                                <span className="field-help">Avatar colour saved successfully.</span>
                            )}
                            {avatarColorSaveStatus === 'error' && (
                                <span className="field-help" role="alert">
                                    Unable to save avatar colour. Please try again.
                                </span>
                            )}
                        </div>

                        {/* Theme Preference */}
                        <div className="profile-field">
                            <label htmlFor="theme-preference">
                                Theme Preference
                            </label>
                            <select
                                id="theme-preference"
                                value={theme}
                                onChange={(e) => setTheme(e.target.value as 'light' | 'dark')}
                            >
                                <option value="light">Light</option>
                                <option value="dark">Dark</option>
                            </select>
                            {themeSaveStatus === 'saving' && (
                                <span className="field-help">Saving theme preference...</span>
                            )}
                            {themeSaveStatus === 'saved' && (
                                <span className="field-help">Theme preference saved successfully.</span>
                            )}
                            {themeSaveStatus === 'error' && (
                                <span className="field-help" role="alert">
                                    Unable to save theme preference. Please try again.
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Profile Actions */}
                    <div className="profile-actions">
                        <button
                            type="button"
                            className="save-profile-btn"
                            onClick={handleSaveProfile}
                            disabled={isSavingProfile}
                        >
                            {isSavingProfile ? 'Saving...' : 'Save Profile'}
                        </button>
                        <button
                            type="button"
                            className="change-password-btn"
                            onClick={() => setIsPasswordDialogOpen(true)}
                        >
                            Change Password
                        </button>
                        <button
                            type="button"
                            className="delete-account-btn"
                            onClick={() => setIsDeleteDialogOpen(true)}
                        >
                            Delete Account
                        </button>
                    </div>
                </section>

                {/* Application Preferences Card */}
                <section
                    className="settings-card application-card"
                    aria-labelledby="application-preferences-heading"
                >
                    <div className="settings-card-header">
                        <h2 id="application-preferences-heading">
                            Application Preference
                        </h2>
                    </div>
                    <div className="application-preferences-content">
                        <div className="application-preference-field">
                            <label htmlFor="startup-page">
                                Open this page on start
                            </label>
                            <div className="application-preference-controls">
                                <div className="startup-view-row">
                                    <select
                                        id="startup-page"
                                        value={startupView}
                                        onChange={(e) => handleStartupViewChange(e.target.value)}
                                        disabled={isSavingStartupView}
                                    >
                                        {startupViewOptions.map((option) => (
                                            <option key={option.value} value={option.value}>
                                                {option.label}
                                            </option>
                                        ))}
                                    </select>
                                    <button
                                        type="button"
                                        className="secondary-action-btn"
                                        onClick={() => handleStartupViewChange('dashboard')}
                                        disabled={isSavingStartupView || startupView === 'dashboard'}
                                    >
                                        Reset to Default
                                    </button>
                                </div>
                                {isSavingStartupView && (
                                    <span className="field-help">Saving startup page preference...</span>
                                )}
                                {startupViewSaveStatus === 'saved' && (
                                    <span className="field-help">
                                        Startup page preference saved successfully.
                                    </span>
                                )}
                                {startupViewSaveStatus === 'error' && (
                                    <span className="field-help" role="alert">
                                        Unable to save startup page preference. Please try again.
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                </section>
            </div>
            {isPasswordDialogOpen && (
                <div
                    className="password-dialog-overlay"
                    onClick={(e) => {
                        if (e.target === e.currentTarget && !isChangingPassword) {
                            closePasswordDialog();
                        }
                    }}
                >
                    <section
                        className="password-dialog"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="password-dialog-title"
                    >
                        <div className="password-dialog-header">
                            <h2 id="password-dialog-title">Change Password</h2>
                            <p>Enter your current password and choose a new password.</p>
                        </div>
                        <form
                            className="password-dialog-form"
                            onSubmit={(e) => {
                                e.preventDefault();
                                handleChangePassword();
                            }}
                        >
                            <div className="password-dialog-field">
                                <label htmlFor="current-password">Current Password</label>
                                <input
                                    id="current-password"
                                    type="password"
                                    autoComplete="current-password"
                                    value={currentPassword}
                                    onChange={(e) => setCurrentPassword(e.target.value)}
                                    required
                                />
                            </div>
                            <div className="password-dialog-field">
                                <label htmlFor="new-password">New Password</label>
                                <input
                                    id="new-password"
                                    type="password"
                                    autoComplete="new-password"
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    minLength={8}
                                    required
                                />
                            </div>
                            <div className="password-dialog-field">
                                <label htmlFor="confirm-password">Confirm New Password</label>
                                <input
                                    id="confirm-password"
                                    type="password"
                                    autoComplete="new-password"
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    minLength={8}
                                    required
                                />
                            </div>
                            <div className="password-dialog-actions">
                                <button
                                    type="button"
                                    className="password-cancel-btn"
                                    onClick={closePasswordDialog}
                                    disabled={isChangingPassword}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="password-submit-btn"
                                    disabled={isChangingPassword}
                                >
                                    {isChangingPassword ? 'Updating...' : 'Update Password'}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}
            {isDeleteDialogOpen && (
                <div
                    className="password-dialog-overlay"
                    onClick={(e) => {
                        if (e.target === e.currentTarget) {
                            closeDeleteDialog();
                        }
                    }}
                >
                    <section
                        className="password-dialog delete-account-dialog"
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="delete-account-dialog-title"
                        aria-describedby="delete-account-dialog-description"
                    >
                        <div className="password-dialog-header">
                            <h2 id="delete-account-dialog-title">
                                Delete Account
                            </h2>
                            <p id="delete-account-dialog-description">
                                Are you sure you want to permanently delete your
                                account? This action cannot be undone.
                            </p>
                        </div>

                        <div className="password-dialog-actions">
                            <button
                                type="button"
                                className="password-cancel-btn"
                                onClick={closeDeleteDialog}
                                disabled={isDeletingAccount}
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                className="delete-account-confirm-btn"
                                onClick={handleDeleteAccount}
                                disabled={isDeletingAccount}
                            >
                                {isDeletingAccount ? 'Deleting...' : 'Delete My Account'}
                            </button>
                        </div>
                    </section>
                </div>
            )}
        </main>
    )
}