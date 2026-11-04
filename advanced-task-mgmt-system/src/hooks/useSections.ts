import { createSection, updateSection, deleteSection, type CreateSectionInput, type UpdateSectionInput } from 
"../api/sectionApi";
import { useAppState } from "../state/StateContext";
import { useToast } from "../state/ToastContext";

export function useSections() {
    const { refreshData } = useAppState();
    const { showToast } = useToast();

    // Create a section and refresh the shared data
    async function addSection(section: CreateSectionInput): Promise<boolean> {
        try {
            await createSection(section);
            await refreshData();
            showToast("Section created successfully.", "success");
            return true;
        } catch (error) {
            console.error("Unable to create section:", error);
            showToast("Failed to create section.", "error");
            return false;
        }
    }

    // Update an existing section
    async function editSection(sectionId: string, updates: UpdateSectionInput): Promise<boolean> {
        try {
            await updateSection(sectionId, updates);
            await refreshData();
            showToast("Section updated successfully.", "success");
            return true;
        } catch (error) {
            console.error("Unable to update section:", error);
            showToast("Failed to update section.", "error");
            return false;
        }
    }

    // Delete a section and refresh the shared data 
    async function removeSection(sectionId: string): Promise<boolean> {
        try {
            await deleteSection(sectionId);
            await refreshData();
            showToast("Section deleted successfully.", "success");
            return true;
        } catch (error) {
            console.error("Unable to delete section:", error);
            showToast("Failed to delete section.", "error");
            return false;
        }
    }

    return { addSection, editSection, removeSection }
}