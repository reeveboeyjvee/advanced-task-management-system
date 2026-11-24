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

    // Create a section and refresh the shared data
    async function addSection(
        section: CreateSectionInput,
        options: {
            notify?: boolean;
            recordAudit?: boolean;
            refresh?: boolean;
        } = {},
    ): Promise<boolean> {
        try {
            await createSection(section, {
                recordAudit: options?.recordAudit,
            });
            if (options.refresh !== false) await refreshData();
            if (options.notify !== false) showToast('Section created successfully.', 'success');
            return true;
        } catch (error) {
            console.error('Unable to create section:', error);
            if (options.notify !== false) showToast('Failed to create section.', 'error');
            return false;
        }
    }

    // Update an existing section
    async function editSection(
        sectionId: string,
        updates: UpdateSectionInput,
        options: { notify?: boolean } = {},
    ): Promise<boolean> {
        try {
            await updateSection(sectionId, updates);
            await refreshData();
            if (options.notify !== false) showToast('Section updated successfully.', 'success');
            return true;
        } catch (error) {
            console.error('Unable to update section:', error);
            if (options.notify !== false) showToast('Failed to update section.', 'error');
            return false;
        }
    }

    // Delete a section and refresh the shared data
    async function removeSection(
        sectionId: string,
        options: { notify?: boolean } = {},
    ): Promise<boolean> {
        try {
            await deleteSection(sectionId);
            await refreshData();
            if (options.notify !== false) showToast('Section deleted successfully.', 'success');
            return true;
        } catch (error) {
            console.error('Unable to delete section:', error);
            if (options.notify !== false) showToast('Failed to delete section.', 'error');
            return false;
        }
    }

    return { addSection, editSection, removeSection };
}
