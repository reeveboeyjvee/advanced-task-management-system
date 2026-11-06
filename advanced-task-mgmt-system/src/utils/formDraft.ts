// THIS IS FOR DEBUGGING TOOL
export function getFormDraftKey(userId: string, formType: string, recordId?: string): string {
    return `taskhub-form-draft:${userId}:${formType}:${recordId ?? 'new'}`;
}

export function readFormDraft<T>(
    key: string,
    fallback: T,
    isValid: (value: unknown) => value is T,
): T {
    try {
        const storedDraft = window.localStorage.getItem(key);
        if (storedDraft === null) return fallback;

        const parsedDraft: unknown = JSON.parse(storedDraft);
        if (isValid(parsedDraft)) return parsedDraft;

        console.error(`Ignoring invalid form draft stored at "${key}".`);
        window.localStorage.removeItem(key);
    } catch (error) {
        console.error(`Unable to read form draft stored at "${key}":`, error);
    }

    return fallback;
}

export function saveFormDraft<T>(key: string, draft: T): void {
    try {
        window.localStorage.setItem(key, JSON.stringify(draft));
    } catch (error) {
        console.error(`Unable to save form draft at "${key}":`, error);
    }
}

export function clearFormDraft(key: string): void {
    try {
        window.localStorage.removeItem(key);
    } catch (error) {
        console.error(`Unable to clear form draft at "${key}":`, error);
    }
}
