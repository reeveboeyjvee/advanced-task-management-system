import {
    createSection,
    updateSection,
    deleteSection,
    type CreateSectionInput,
    type UpdateSectionInput,
} from '../api/sectionApi';
import { useAppStatus } from '../state/StateContext';
import { useToast } from '../state/ToastContext';

export function useSections() {
    const { refreshData } = useAppStatus();
    const { showToast } = useToast();

    // Create a section and refresh the shared data.
    async function addSection(
        section: CreateSectionInput,
        options: {
            notify?: boolean;
            recordAudit?: boolean;
            refresh?: boolean;
        } = {},
    ): Promise<boolean> {
        try {
            // Save the new section and pass the audit-recording preference to the API.
            await createSection(section, {
                recordAudit: options?.recordAudit,
            });

            // Refresh application data unless the caller handles the update separately.
            if (options.refresh !== false) await refreshData();

            // Show a success message unless notifications have been disabled.
            if (options.notify !== false) showToast('Section created successfully.', 'success');
            return true;
        } catch (error) {
            console.error('Unable to create section:', error);

            // Notify the user when section creation fails, unless notifications are disabled.
            if (options.notify !== false) showToast('Failed to create section.', 'error');
            return false;
        }
    }

    // Update an existing section.
    async function editSection(
        sectionId: string,
        updates: UpdateSectionInput,
        options: { notify?: boolean } = {},
    ): Promise<boolean> {
        try {
            // Apply the supplied changes to the selected section.
            await updateSection(sectionId, updates);

            // Reload shared data so the updated section is reflected in the UI.
            await refreshData();

            if (options.notify !== false) showToast('Section updated successfully.', 'success');
            return true;
        } catch (error) {
            console.error('Unable to update section:', error);

            if (options.notify !== false) showToast('Failed to update section.', 'error');
            return false;
        }
    }

    // Delete a section and refresh the shared data.
    async function removeSection(
        sectionId: string,
        options: { notify?: boolean } = {},
    ): Promise<boolean> {
        try {
            // Delete the selected section through the section API.
            await deleteSection(sectionId);

            // Refresh shared data to reflect the deletion.
            await refreshData();

            if (options.notify !== false) showToast('Section deleted successfully.', 'success');
            return true;
        } catch (error) {
            console.error('Unable to delete section:', error);

            if (options.notify !== false) showToast('Failed to delete section.', 'error');
            return false;
        }
    }

    // Expose the section operations so components can create, edit and delete sections.
    return { addSection, editSection, removeSection };
}
