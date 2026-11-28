import { useCallback, useEffect, useState, useRef } from 'react';
import { useProfileState } from '../state/StateContext';
import { useTheme } from '../state/ThemeContext';
import { useToast } from '../state/ToastContext';
import { useAuth } from '../hooks/useAuth';
import {
    requestEmailChange,
    changeUserPassword,
    deleteUserAccount,
    updateStartupView,
    uploadUserAvatar,
    deleteUserAvatar,
} from '../api/userApi';
import Cropper from 'react-easy-crop';
import type { Area } from 'react-easy-crop';
import '../styles/SettingsPage.css';

// Check whether the supplied value is a valid six-digit HEX colour. 
function isValidHex(value: string): boolean {
    return /^#[0-9A-Fa-f]{6}$/.test(value);
}

// Validate the email format before sending an email change request.
function isValidEmail(value: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

// Choose a text colour that remains readable against the avatar background.
function getAvatarTextColor(hex: string): string {
    // Extract the red, green and blue values from the hexadecimal colour.
    const red = parseInt(hex.slice(1, 3), 16);
    const green = parseInt(hex.slice(3, 5), 16);
    const blue = parseInt(hex.slice(5, 7), 16);

    // Calculate the background brightness using the RGB values.
    // Each colour channel has a different weight based on human visual perception.
    const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;

    // Use dark text on bright backgrounds and white text on dark backgrounds.
    return luminance > 0.55 ? '#17181d' : '#ffffff';
}

// Generate initials from the user's name when no profile picture is available.
function getInitials(name: string): string {
    return (
        name
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part.charAt(0).toUpperCase())
            .join('') || '?'
    );
}

// Define the available pages users can select as their application startup page.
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

// Set the maximum permitted profile picture size to 2 MB.
const MAX_AVATAR_SIZE = 2 * 1024 * 1024;

// Restrict profile picture uploads to the supported image formats.
const ALLOWED_AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Check the selected file's format and size before allowing an upload.
function isValidAvatarFile(file: File): boolean {
    return ALLOWED_AVATAR_TYPES.includes(file.type) && file.size <= MAX_AVATAR_SIZE;
}

// Load an image from its URL before using it for cropping.
function createImage(url: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const image = new Image();

        image.addEventListener('load', () => resolve(image));
        image.addEventListener('error', reject);

        image.src = url;
    });
}

// Create a new image file using only the area selected by the user in the cropper.
// The canvas allows the selected crop area to be exported as a separate image.
async function getCroppedImage(imageSrc: string, pixelCrop: Area): Promise<File> {
    const image = await createImage(imageSrc);
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');

    if (!context) {
        throw new Error('Unable to process the selected image.');
    }

    // Use a fixed square output size so uploaded profile pictures have consistent dimensions.
    const outputSize = 512;
    canvas.width = outputSize;
    canvas.height = outputSize;

    // Draw only the selected portion of the original image onto the canvas.
    // This ensures that the final picture contains the crop area chosen by the user.
    context.drawImage(
        image,
        pixelCrop.x,
        pixelCrop.y,
        pixelCrop.width,
        pixelCrop.height,
        0,
        0,
        outputSize,
        outputSize,
    );

    // Convert the canvas image into a JPEG file that can be uploaded to Supabase Storage.
    const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
            (result) => {
                if (result) {
                    resolve(result);
                } else {
                    reject(new Error('Unable to create the cropped image.'));
                }
            },
            'image/jpeg',
            0.9,
        );
    });

    return new File([blob], 'profile.jpg', { type: 'image/jpeg' });
}

export default function SettingsPage() {
    // Get profile information and avatar-related functions from the shared profile context.
    const {
        profile,
        updateProfile,
        avatarColor,
        setAvatarColor,
        avatarColorSaveStatus,
        avatarUrl,
        updateAvatarUrl,
        removeAvatarUrl,
    } = useProfileState();

    // Access the current theme and its update status.
    const { theme, setTheme, themeSaveStatus } = useTheme();

    // Use toast messages to provide feedback after user actions.
    const { showToast } = useToast();

    // Get the authenticated user so account-specific operations can use their ID.
    const { user } = useAuth();

    // Store the profile form values separately so users can edit them before saving.
    const [displayName, setDisplayName] = useState('');
    const [email, setEmail] = useState('');
    const [hexInput, setHexInput] = useState(avatarColor);

    // Store the selected avatar file and its temporary preview URL.
    const [avatarFile, setAvatarFile] = useState<File | null>(null);
    const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
    const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
    const [isRemovingAvatar, setIsRemovingAvatar] = useState(false);

    // Keep a reference to the temporary preview URL so it can be released when no longer needed.
    const avatarPreviewUrlRef = useRef<string | null>(null);

    // Keep a reference to the hidden file input so the visible button can open the file picker.
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Store the selected image while the user adjusts its crop.
    const [cropImageUrl, setCropImageUrl] = useState<string | null>(null);
    const [crop, setCrop] = useState({ x: 0, y: 0 });
    const [zoom, setZoom] = useState(1);
    const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
    const [isCropOpen, setIsCropOpen] = useState(false);
    const [isProcessingCrop, setIsProcessingCrop] = useState(false);
    const [isPreparingCrop, setIsPreparingCrop] = useState(false);

    // Keep a reference to the current crop image URL so it can be released when no longer needed.
    const cropImageUrlRef = useRef<string | null>(null);

    // Keep references to the cropper dialog and the button that opened it.
    // These references allow keyboard focus to move into the dialog and return
    // to the original button when the dialog closes.
    const cropDialogRef = useRef<HTMLDivElement>(null);
    const cropTriggerRef = useRef<HTMLButtonElement | null>(null);
    const wasCropOpenRef = useRef(false);

    // Always show the top of the page when Settings is first opened.
    // Without this, the browser may keep the scroll position from the previous page.
    useEffect(() => {
        window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }, []);

    // Release temporary image URLs when SettingsPage unmounts.
    // Object URLs are created for local image previews and should be revoked when no longer needed.
    useEffect(() => {
        return () => {
            if (cropImageUrlRef.current) {
                URL.revokeObjectURL(cropImageUrlRef.current);
            }
            if (avatarPreviewUrlRef.current) {
                URL.revokeObjectURL(avatarPreviewUrlRef.current);
            }
        };
    }, []);

    // Clear the selected avatar and release its temporary preview URL.
    function clearAvatarSelection() {
        if (avatarPreviewUrlRef.current) {
            URL.revokeObjectURL(avatarPreviewUrlRef.current);
            avatarPreviewUrlRef.current = null;
        }

        setAvatarPreviewUrl(null);
        setAvatarFile(null);
    }

    // Track the saving state and pending email confirmation for profile updates.
    const [isSavingProfile, setIsSavingProfile] = useState(false);
    const [pendingEmail, setPendingEmail] = useState<string | null>(null);

    // Store the password dialog fields and its current loading state.
    const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [isChangingPassword, setIsChangingPassword] = useState(false);

    // Keep references to the password dialog and the button that opens it.
    // This allows focus to be managed when the dialog opens and closes.
    const passwordDialogRef = useRef<HTMLElement>(null);
    const passwordDialogTriggerRef = useRef<HTMLButtonElement>(null);

    // Remember whether the password dialog has been opened before.
    // This prevents focus from being moved to the "Change Password" button on the first page load.
    const wasPasswordDialogOpenRef = useRef(false);

    // Track whether the account deletion dialog is open and whether deletion is in progress.
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
    const [isDeletingAccount, setIsDeletingAccount] = useState(false);

    // Keep references to the delete dialog and the button that opens it.
    // These references help restore keyboard focus after the dialog is closed.
    const deleteDialogRef = useRef<HTMLElement>(null);
    const deleteDialogTriggerRef = useRef<HTMLButtonElement>(null);

    // Remember whether the delete dialog has been opened before.
    // This prevents focus from being moved to the "Delete Account" button on the first page load.
    const wasDeleteDialogOpenRef = useRef(false);

    // Store the user's preferred startup page and its saving status.
    const [startupView, setStartupView] = useState('dashboard');
    const [isSavingStartupView, setIsSavingStartupView] = useState(false);
    const [startupViewSaveStatus, setStartupViewSaveStatus] = useState<'idle' | 'saved' | 'error'>(
        'idle',
    );

    // Load the current user's profile information into the editable form fields.
    // This allows the saved name and email address to appear when the page is opened.
    useEffect(() => {
        if (profile) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setDisplayName(profile.name);
            setEmail(profile.email);
        }
    }, [profile]);

    // Load the user's preferred startup page from Auth metadata.
    // Use Dashboard as the default if the saved value is not one of the available pages.
    useEffect(() => {
        if (user) {
            const savedView = user.user_metadata?.startup_view;

            // Use the saved page only if it matches one of the available options.
            // Otherwise, fall back to the default Dashboard page.
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setStartupView(
                typeof savedView === 'string' &&
                    startupViewOptions.some((option) => option.value === savedView)
                    ? savedView
                    : 'dashboard',
            );
        }
    }, [user]);

    // Keep the editable HEX field synchronized with the avatar colour stored in shared state.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setHexInput(avatarColor);
    }, [avatarColor]);

    // Update the HEX input and apply the colour only when the entered value is valid.
    function handleHexChange(value: string) {
        setHexInput(value);

        if (isValidHex(value)) {
            setAvatarColor(value);
        }
    }

    // Update the shared avatar colour and the HEX input when the colour picker is used.
    function handleColorChange(value: string) {
        setAvatarColor(value);
        setHexInput(value);
    }

    // Validate and save the user's display name and email address.
    async function handleSaveProfile() {
        const trimmedName = displayName.trim();
        const trimmedEmail = email.trim();

        // Prevent the profile from being saved without a display name.
        if (!trimmedName) {
            showToast('Name is required.', 'error');
            return;
        }

        // Check the email format before submitting the profile changes.
        if (!isValidEmail(trimmedEmail)) {
            showToast('Please enter a valid email address.', 'error');
            return;
        }

        // Prevent another save request while the current one is running.
        if (isSavingProfile) return;

        // Compare email addresses without treating uppercase and lowercase as different.
        const emailChanged = trimmedEmail.toLowerCase() !== profile?.email.toLowerCase();

        // Do not allow another email change while an earlier confirmation is pending.
        if (emailChanged && pendingEmail) {
            showToast(
                'An email confirmation is already pending. Complete that request before requesting another change.',
                'error',
            );
            return;
        }

        setIsSavingProfile(true);

        try {
            // Update the display name through the shared profile update function.
            await updateProfile(trimmedName);
        } catch (error) {
            console.error('Unable to update profile:', error);
            showToast('Unable to save your profile.', 'error');
            setIsSavingProfile(false);
            return;
        }

        if (emailChanged) {
            try {
                // Request an email change through Supabase, which requires confirmation.
                await requestEmailChange(trimmedEmail);
                setPendingEmail(trimmedEmail);
                showToast('Name saved. Please confirm your new email address.', 'success');
            } catch (error) {
                console.error('Unable to request email change:', error);

                // Display a specific message when the email request is rate-limited.
                const errorMessage = error instanceof Error ? error.message.toLowerCase() : '';

                if (errorMessage.includes('rate limit')) {
                    showToast('Too many email requests. Please wait before trying again.', 'error');
                } else {
                    showToast('Name saved, but the email change request failed.', 'error');
                }
            }
        } else {
            showToast('Profile updated successfully.', 'success');
        }

        setIsSavingProfile(false);
    }

    // Close the password dialog and clear its fields when no password update is running.
    const closePasswordDialog = useCallback(() => {
        if (isChangingPassword) return;
        setIsPasswordDialogOpen(false);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
    }, [isChangingPassword]);

    // Move keyboard focus into the password dialog when it opens.
    // When the dialog closes, return focus to the button that opened it.
    // FIX: focus is only returned if the dialog was actually open before.
    // Previously this ran on the first render too, which focused the "Change Password"
    // button at the bottom of the card and made the browser scroll the page down to it.
    useEffect(() => {
        if (isPasswordDialogOpen) {
            document.getElementById('current-password')?.focus();
            wasPasswordDialogOpenRef.current = true;
        } else if (wasPasswordDialogOpenRef.current) {
            passwordDialogTriggerRef.current?.focus();
            wasPasswordDialogOpenRef.current = false;
        }
    }, [isPasswordDialogOpen]);

    // Keep keyboard navigation inside the password dialog and support Escape to close it.
    // This prevents keyboard users from moving to page elements behind the open dialog.
    useEffect(() => {
        if (!isPasswordDialogOpen) return;

        function handleDialogKeyDown(event: KeyboardEvent) {
            const dialog = passwordDialogRef.current;

            if (!dialog) return;

            // Allow users to close the dialog with Escape unless a password update is in progress.
            if (event.key === 'Escape') {
                event.preventDefault();
                closePasswordDialog();
                return;
            }

            if (event.key !== 'Tab') return;

            // Find the enabled interactive elements inside the dialog.
            // Their positions determine where keyboard focus should move.
            const focusableElements = dialog.querySelectorAll<HTMLElement>(
                'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [href], [tabindex]:not([tabindex="-1"])',
            );

            if (focusableElements.length === 0) return;

            const firstElement = focusableElements[0];
            const lastElement = focusableElements[focusableElements.length - 1];

            // If Shift + Tab is pressed on the first element, move focus to the last element.
            if (event.shiftKey && document.activeElement === firstElement) {
                event.preventDefault();
                lastElement.focus();
                // If Tab is pressed on the last element, move focus back to the first element.
            } else if (!event.shiftKey && document.activeElement === lastElement) {
                event.preventDefault();
                firstElement.focus();
            }
        }

        document.addEventListener('keydown', handleDialogKeyDown);

        return () => {
            document.removeEventListener('keydown', handleDialogKeyDown);
        };
    }, [isPasswordDialogOpen, isChangingPassword, closePasswordDialog]);

    // Validate the password fields and submit the password change request.
    async function handleChangePassword() {
        if (!currentPassword || !newPassword || !confirmPassword) {
            showToast('Please complete all password fields.', 'error');
            return;
        }

        // Enforce the minimum password length before sending the request.
        if (newPassword.length < 8) {
            showToast('New password must be at least 8 characters.', 'error');
            return;
        }

        // Ensure the confirmation field matches the new password.
        if (newPassword !== confirmPassword) {
            showToast('New passwords do not match.', 'error');
            return;
        }

        // Prevent users from reusing their current password.
        if (currentPassword === newPassword) {
            showToast('New password must be different from your current password.', 'error');
            return;
        }

        if (isChangingPassword) return;

        setIsChangingPassword(true);

        try {
            // Send the current and new passwords to the password update API function.
            await changeUserPassword(currentPassword, newPassword);

            // Clear the password fields and close the dialog after a successful update.
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
            setIsPasswordDialogOpen(false);
            showToast('Password updated successfully.', 'success');
        } catch (error) {
            console.error('Unable to change password:', error);
            showToast(
                error instanceof Error ? error.message : 'Unable to update your password.',
                'error',
            );
        } finally {
            // Reset the loading state whether the request succeeds or fails.
            setIsChangingPassword(false);
        }
    }

    // Close the account deletion dialog unless an account deletion is in progress.
    const closeDeleteDialog = useCallback(() => {
        if (isDeletingAccount) return;
        setIsDeleteDialogOpen(false);
    }, [isDeletingAccount]);

    // Move keyboard focus into the delete dialog when it opens.
    // When the dialog closes, return focus to the button that opened it.
    // FIX: same as the password dialog — only restore focus after the dialog was really open,
    // so the "Delete Account" button is not focused (and scrolled into view) on first load.
    useEffect(() => {
        if (isDeleteDialogOpen) {
            deleteDialogRef.current
                ?.querySelector<HTMLButtonElement>('.password-cancel-btn')
                ?.focus();
            wasDeleteDialogOpenRef.current = true;
        } else if (wasDeleteDialogOpenRef.current) {
            deleteDialogTriggerRef.current?.focus();
            wasDeleteDialogOpenRef.current = false;
        }
    }, [isDeleteDialogOpen]);

    // Keep keyboard navigation inside the delete dialog and support Escape to close it.
    // This prevents keyboard users from moving to page elements behind the open dialog.
    useEffect(() => {
        if (!isDeleteDialogOpen) return;

        function handleDialogKeyDown(event: KeyboardEvent) {
            const dialog = deleteDialogRef.current;

            if (!dialog) return;

            // Allow users to close the dialog with Escape unless deletion is in progress.
            if (event.key === 'Escape') {
                event.preventDefault();
                closeDeleteDialog();
                return;
            }

            if (event.key !== 'Tab') return;

            // Find the enabled interactive elements inside the dialog.
            const focusableElements = dialog.querySelectorAll<HTMLElement>(
                'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [href], [tabindex]:not([tabindex="-1"])',
            );

            if (focusableElements.length === 0) return;

            const firstElement = focusableElements[0];
            const lastElement = focusableElements[focusableElements.length - 1];

            // Wrap keyboard focus from the first element to the last when Shift + Tab is pressed.
            if (event.shiftKey && document.activeElement === firstElement) {
                event.preventDefault();
                lastElement.focus();
                // Wrap keyboard focus from the last element to the first when Tab is pressed.
            } else if (!event.shiftKey && document.activeElement === lastElement) {
                event.preventDefault();
                firstElement.focus();
            }
        }

        document.addEventListener('keydown', handleDialogKeyDown);

        return () => {
            document.removeEventListener('keydown', handleDialogKeyDown);
        };
    }, [isDeleteDialogOpen, isDeletingAccount, closeDeleteDialog]);

    // Permanently delete the authenticated user's account.
    async function handleDeleteAccount() {
        if (isDeletingAccount) return;
        setIsDeletingAccount(true);

        try {
            // Call the account deletion API and redirect to the login page after success.
            await deleteUserAccount();
            window.location.assign('/login');
        } catch (error) {
            console.error('Unable to delete account:', error);
            showToast(
                error instanceof Error ? error.message : 'Unable to delete your account.',
                'error',
            );
            setIsDeletingAccount(false);
        }
    }

    // Save the selected startup page to Supabase Auth metadata.
    async function handleStartupViewChange(value: string) {
        if (isSavingStartupView) return;

        // Update the selected value immediately so the interface responds to the user's choice.
        setStartupView(value);
        setIsSavingStartupView(true);
        setStartupViewSaveStatus('idle');

        try {
            // Persist the selected startup page in the authenticated user's metadata.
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

    // Validate and store the selected profile picture for preview.
    function handleAvatarSelection(file?: File) {
        if (!file) return;

        // Check the image format and file size before opening the cropper.
        if (!isValidAvatarFile(file)) {
            showToast('Please select a JPEG, PNG or WebP image smaller than 2 MB.', 'error');
            return;
        }

        // Release the previous crop image URL before selecting another image.
        if (cropImageUrlRef.current) {
            URL.revokeObjectURL(cropImageUrlRef.current);
        }

        // Create a temporary URL so the cropper can display the selected image.
        // The image can be previewed and adjusted before being uploaded.
        const imageUrl = URL.createObjectURL(file);

        cropImageUrlRef.current = imageUrl;
        setCropImageUrl(imageUrl);

        // Reset the crop position and zoom for the newly selected image.
        setCrop({ x: 0, y: 0 });
        setZoom(1);
        setCroppedAreaPixels(null);

        // Open the crop adjustment dialog.
        setIsCropOpen(true);
    }

    // Open the cropper using the current profile picture or selected preview.
    async function handleEditAvatarCrop() {
        const imageSource = avatarPreviewUrl || avatarUrl;

        if (!imageSource || isPreparingCrop) return;

        setIsPreparingCrop(true);

        try {
            // Fetch the current picture and create a temporary URL for the cropper.
            const response = await fetch(imageSource);

            if (!response.ok) {
                throw new Error('Unable to load the current profile picture.');
            }

            const imageBlob = await response.blob();
            const imageUrl = URL.createObjectURL(imageBlob);

            // Release any previous crop image before opening another one.
            if (cropImageUrlRef.current) {
                URL.revokeObjectURL(cropImageUrlRef.current);
            }

            cropImageUrlRef.current = imageUrl;
            setCropImageUrl(imageUrl);

            // Start with the default crop position and zoom.
            setCrop({ x: 0, y: 0 });
            setZoom(1);
            setCroppedAreaPixels(null);

            setIsCropOpen(true);
        } catch (error) {
            console.error('Unable to open profile picture cropper:', error);
            showToast('Unable to edit the current profile picture.', 'error');
        } finally {
            setIsPreparingCrop(false);
        }
    }

    // Upload the selected profile picture to Supabase Storage.
    async function handleAvatarUpload() {
        // Ensure a user is authenticated, a file is selected, and no upload is already running.
        if (!user?.id || !avatarFile || isUploadingAvatar) return;

        setIsUploadingAvatar(true);

        try {
            // Upload the image and retrieve its signed URL for displaying the profile picture.
            const signedUrl = await uploadUserAvatar(user.id, avatarFile);

            // Update the shared avatar URL so other components can display the new picture.
            updateAvatarUrl(user.id, signedUrl);
            clearAvatarSelection();

            showToast('Profile picture updated successfully.', 'success');
        } catch (error) {
            console.error('Unable to upload profile picture:', error);
            showToast('Unable to upload profile picture.', 'error');
        } finally {
            setIsUploadingAvatar(false);
        }
    }

    // Remove the stored profile picture.
    async function handleAvatarRemoval() {
        if (!user?.id || isRemovingAvatar) return;

        // Clear an unuploaded preview without deleting the stored picture.
        if (avatarFile) {
            clearAvatarSelection();
            return;
        }

        if (!avatarUrl) return;

        setIsRemovingAvatar(true);

        try {
            // Delete the user's stored avatar from Supabase Storage.
            await deleteUserAvatar(user.id);

            // Remove the cached signed URL from shared state so the initials are displayed again.
            removeAvatarUrl(user.id);

            showToast('Profile picture removed successfully.', 'success');
        } catch (error) {
            console.error('Unable to remove profile picture:', error);
            showToast('Unable to remove profile picture.', 'error');
        } finally {
            setIsRemovingAvatar(false);
        }
    }

    // Save the final crop dimensions when the user finishes adjusting the image.
    const onCropComplete = useCallback((_croppedArea: Area, croppedAreaPixels: Area) => {
        setCroppedAreaPixels(croppedAreaPixels);
    }, []);

    // Convert the selected crop area into an upload-ready image file and prepare its preview.
    async function handleCropConfirmation() {
        if (!cropImageUrl || !croppedAreaPixels || isProcessingCrop) return;

        setIsProcessingCrop(true);

        try {
            // Convert the selected crop area into an upload-ready image file.
            const croppedFile = await getCroppedImage(cropImageUrl, croppedAreaPixels);

            // Release the previous avatar preview URL before replacing it.
            if (avatarPreviewUrlRef.current) {
                URL.revokeObjectURL(avatarPreviewUrlRef.current);
            }

            const previewUrl = URL.createObjectURL(croppedFile);

            avatarPreviewUrlRef.current = previewUrl;
            setAvatarPreviewUrl(previewUrl);
            setAvatarFile(croppedFile);

            // Close the cropper and release the original selected image URL.
            URL.revokeObjectURL(cropImageUrl);
            cropImageUrlRef.current = null;
            setIsCropOpen(false);
            setCropImageUrl(null);
            setCrop({ x: 0, y: 0 });
            setZoom(1);
            setCroppedAreaPixels(null);

            showToast('Picture cropped successfully. You can now upload it.', 'success');
        } catch (error) {
            console.error('Error cropping profile picture:', error);
            showToast('Unable to crop the selected picture.', 'error');
        } finally {
            setIsProcessingCrop(false);
        }
    }

    // Cancel cropping, release the temporary image URL, and reset the crop settings.
    const handleCropCancellation = useCallback(() => {
        // Release the temporary image URL when the user cancels cropping.
        if (cropImageUrlRef.current) {
            URL.revokeObjectURL(cropImageUrlRef.current);
        }

        cropImageUrlRef.current = null;
        setCropImageUrl(null);
        setIsCropOpen(false);

        // Reset the crop settings for the next image selection.
        setCrop({ x: 0, y: 0 });
        setZoom(1);
        setCroppedAreaPixels(null);
    }, []);

    // Move focus into the cropper when it opens and restore it to its trigger when it closes.
    // This helps keyboard users continue from the button they used to open the cropper.
    // (This effect already used wasCropOpenRef, so it never caused the scroll problem.)
    useEffect(() => {
        if (isCropOpen) {
            cropDialogRef.current?.querySelector<HTMLButtonElement>('.avatar-crop-cancel')?.focus();

            wasCropOpenRef.current = true;
        } else if (wasCropOpenRef.current) {
            cropTriggerRef.current?.focus();
            wasCropOpenRef.current = false;
        }
    }, [isCropOpen]);

    // Keep keyboard navigation inside the cropper and support Escape to close it.
    // This prevents focus from moving to elements behind the open cropper dialog.
    useEffect(() => {
        if (!isCropOpen) return;

        function handleCropDialogKeyDown(event: KeyboardEvent) {
            const dialog = cropDialogRef.current;

            if (!dialog) return;

            // Allow users to close the cropper with Escape unless image processing is in progress.
            if (event.key === 'Escape') {
                event.preventDefault();

                if (!isProcessingCrop) {
                    handleCropCancellation();
                }

                return;
            }

            if (event.key !== 'Tab') return;

            // Find the enabled interactive elements inside the cropper dialog.
            const focusableElements = dialog.querySelectorAll<HTMLElement>(
                'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [href], [tabindex]:not([tabindex="-1"])',
            );

            if (focusableElements.length === 0) return;

            const firstElement = focusableElements[0];
            const lastElement = focusableElements[focusableElements.length - 1];

            // Move focus to the last element when Shift + Tab is pressed on the first element.
            if (event.shiftKey && document.activeElement === firstElement) {
                event.preventDefault();
                lastElement.focus();
                // Move focus to the first element when Tab is pressed on the last element.
            } else if (!event.shiftKey && document.activeElement === lastElement) {
                event.preventDefault();
                firstElement.focus();
            }
        }

        document.addEventListener('keydown', handleCropDialogKeyDown);

        return () => {
            document.removeEventListener('keydown', handleCropDialogKeyDown);
        };
    }, [isCropOpen, isProcessingCrop, handleCropCancellation]);

    // Check whether a saved profile picture or a newly selected preview is available.
    const hasProfilePicture = Boolean(avatarPreviewUrl || avatarUrl);

    return (
        <div className="settings-page">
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
                        {/* Avatar Preview and Profile Picture Controls */}
                        <div className="profile-avatar-section">
                            <div
                                className="profile-avatar"
                                style={{
                                    backgroundColor:
                                        avatarPreviewUrl || avatarUrl ? 'transparent' : avatarColor,
                                    color: getAvatarTextColor(avatarColor),
                                }}
                                role="img"
                                aria-label="Profile avatar preview"
                            >
                                {avatarPreviewUrl || avatarUrl ? (
                                    <img
                                        src={avatarPreviewUrl || avatarUrl || undefined}
                                        alt="Profile"
                                    />
                                ) : (
                                    getInitials(displayName)
                                )}
                            </div>
                            <div className="profile-avatar-description">
                                <span>Profile picture</span>
                                <p>JPEG, PNG or WebP. Maximum size: 2 MB.</p>
                                <div className="profile-avatar-actions">
                                    <input
                                        ref={fileInputRef}
                                        id="profile-picture-upload"
                                        className="visually-hidden"
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp"
                                        disabled={isUploadingAvatar || isRemovingAvatar}
                                        onChange={(e) => {
                                            handleAvatarSelection(e.target.files?.[0]);
                                            e.currentTarget.value = '';
                                        }}
                                    />
                                    <button
                                        type="button"
                                        className="avatar-upload-btn"
                                        onClick={(e) => {
                                            cropTriggerRef.current = e.currentTarget;
                                            fileInputRef.current?.click();
                                        }}
                                        disabled={isUploadingAvatar || isRemovingAvatar}
                                    >
                                        Choose Picture
                                    </button>
                                    {(avatarUrl || avatarFile) && (
                                        <button
                                            type="button"
                                            className="avatar-upload-btn"
                                            onClick={(e) => {
                                                cropTriggerRef.current = e.currentTarget;
                                                handleEditAvatarCrop();
                                            }}
                                            disabled={
                                                isUploadingAvatar ||
                                                isRemovingAvatar ||
                                                isPreparingCrop
                                            }
                                        >
                                            {isPreparingCrop ? 'Opening...' : 'Edit Crop'}
                                        </button>
                                    )}
                                    {avatarFile && (
                                        <button
                                            type="button"
                                            className="avatar-upload-btn"
                                            onClick={handleAvatarUpload}
                                            disabled={isUploadingAvatar}
                                        >
                                            {isUploadingAvatar ? 'Uploading...' : 'Upload Picture'}
                                        </button>
                                    )}
                                    {(avatarUrl || avatarFile) && (
                                        <button
                                            type="button"
                                            className="avatar-remove-btn"
                                            onClick={handleAvatarRemoval}
                                            disabled={isUploadingAvatar || isRemovingAvatar}
                                        >
                                            {isRemovingAvatar
                                                ? 'Removing...'
                                                : avatarFile
                                                  ? 'Cancel Selection'
                                                  : 'Remove Picture'}
                                        </button>
                                    )}
                                </div>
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
                            <label htmlFor="avatar-color-hex">Avatar Colour</label>
                            <div className="avatar-color-controls">
                                <input
                                    id="avatar-color-picker"
                                    className="avatar-color-picker"
                                    type="color"
                                    value={avatarColor}
                                    onChange={(e) => handleColorChange(e.target.value)}
                                    disabled={hasProfilePicture}
                                    aria-label="Choose avatar colour"
                                />
                                <input
                                    id="avatar-color-hex"
                                    className="avatar-hex-input"
                                    type="text"
                                    value={hexInput}
                                    onChange={(e) => handleHexChange(e.target.value)}
                                    disabled={hasProfilePicture}
                                    placeholder="#808080"
                                    maxLength={7}
                                    spellCheck={false}
                                    aria-invalid={hexInput.length > 0 && !isValidHex(hexInput)}
                                    aria-describedby="avatar-color-help"
                                />
                            </div>
                            <span id="avatar-color-help" className="field-help">
                                {hasProfilePicture
                                    ? 'Remove your profile picture to customize your avatar colour.'
                                    : 'Choose a colour or enter a HEX value, such as #808080.'}
                            </span>
                            <span className="field-help" role="status" aria-live="polite">
                                {avatarColorSaveStatus === 'saving'
                                    ? 'Saving avatar colour...'
                                    : avatarColorSaveStatus === 'saved'
                                      ? 'Avatar colour saved successfully.'
                                      : ''}
                            </span>
                            {avatarColorSaveStatus === 'error' && (
                                <span className="field-help" role="alert">
                                    Unable to save avatar colour. Please try again.
                                </span>
                            )}
                        </div>

                        {/* Theme Preference */}
                        <div className="profile-field">
                            <label htmlFor="theme-preference">Theme Preference</label>
                            <select
                                id="theme-preference"
                                value={theme}
                                onChange={(e) => setTheme(e.target.value as 'light' | 'dark')}
                            >
                                <option value="light">Light</option>
                                <option value="dark">Dark</option>
                            </select>
                            <span className="field-help" role="status" aria-live="polite">
                                {themeSaveStatus === 'saving'
                                    ? 'Saving theme preference...'
                                    : themeSaveStatus === 'saved'
                                      ? 'Theme preference saved successfully.'
                                      : ''}
                            </span>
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
                            ref={passwordDialogTriggerRef}
                            type="button"
                            className="change-password-btn"
                            onClick={() => setIsPasswordDialogOpen(true)}
                        >
                            Change Password
                        </button>
                        <button
                            ref={deleteDialogTriggerRef}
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
                        <h2 id="application-preferences-heading">Application Preference</h2>
                    </div>
                    <div className="application-preferences-content">
                        <div className="application-preference-field">
                            <label htmlFor="startup-page">Open this page on start</label>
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
                                        disabled={
                                            isSavingStartupView || startupView === 'dashboard'
                                        }
                                    >
                                        Reset to Default
                                    </button>
                                </div>
                                <span className="field-help" role="status" aria-live="polite">
                                    {isSavingStartupView
                                        ? 'Saving startup page preference...'
                                        : startupViewSaveStatus === 'saved'
                                          ? 'Startup page preference saved successfully.'
                                          : ''}
                                </span>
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

            {/* Change Password Dialog */}
            {isPasswordDialogOpen && (
                <div className="password-dialog-overlay">
                    <section
                        ref={passwordDialogRef}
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

            {/* Account Deletion Dialog */}
            {isDeleteDialogOpen && (
                <div className="password-dialog-overlay">
                    <section
                        ref={deleteDialogRef}
                        className="password-dialog delete-account-dialog"
                        role="alertdialog"
                        aria-modal="true"
                        aria-labelledby="delete-account-dialog-title"
                        aria-describedby="delete-account-dialog-description"
                    >
                        <div className="password-dialog-header">
                            <h2 id="delete-account-dialog-title">Delete Account</h2>
                            <p id="delete-account-dialog-description">
                                Are you sure you want to permanently delete your account? This
                                action cannot be undone.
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

            {/* Profile Picture Cropper Dialog */}
            {isCropOpen && cropImageUrl && (
                <div className="avatar-crop-overlay">
                    <div
                        ref={cropDialogRef}
                        className="avatar-crop-dialog"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="avatar-crop-title"
                        aria-describedby="avatar-crop-description"
                    >
                        <h2 id="avatar-crop-title">Adjust Profile Picture</h2>
                        <p id="avatar-crop-description">
                            Drag the image to reposition it and adjust the zoom.
                        </p>
                        <div className="avatar-crop-container">
                            <Cropper
                                image={cropImageUrl}
                                crop={crop}
                                zoom={zoom}
                                aspect={1}
                                cropShape="round"
                                showGrid={false}
                                onCropChange={setCrop}
                                onZoomChange={setZoom}
                                onCropComplete={onCropComplete}
                            />
                        </div>
                        <div className="avatar-crop-zoom">
                            <label htmlFor="avatar-zoom">Zoom</label>
                            <input
                                id="avatar-zoom"
                                type="range"
                                min={1}
                                max={3}
                                step={0.1}
                                value={zoom}
                                onChange={(event) => setZoom(Number(event.target.value))}
                            />
                        </div>
                        <div className="avatar-crop-actions">
                            <button
                                type="button"
                                className="avatar-crop-cancel"
                                disabled={isProcessingCrop}
                                onClick={handleCropCancellation}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                className="avatar-crop-confirm"
                                disabled={!croppedAreaPixels || isProcessingCrop}
                                onClick={handleCropConfirmation}
                            >
                                {isProcessingCrop ? 'Processing...' : 'Use This Picture'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}