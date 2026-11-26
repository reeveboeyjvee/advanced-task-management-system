import {
    createContext,
    useContext,
    useEffect,
    useState,
    useCallback,
    type ReactNode,
    useMemo,
} from 'react';
import { createPortal } from 'react-dom';

// Define the notification types that the application can display.
export type ToastType = 'success' | 'error' | 'warning' | 'info';

// Define the optional button displayed inside a notification.
interface ToastAction {
    label: string;
    onClick: () => void;
}

// Define the information needed to display a notification.
interface ToastMessage {
    id: number;
    message: string;
    type: ToastType;
    action?: ToastAction;
}

// Define the functions that components can access through ToastContext.
interface ToastContextType {
    showToast: (message: string, type?: ToastType, action?: ToastAction) => void;
    hideToast: () => void;
}

// Create a context to share notification functions across the application.
const ToastContext = createContext<ToastContextType | null>(null);

// ToastProvider manages notifications and makes them available throughout the application.
export function ToastProvider({ children }: { children: ReactNode }) {
    // Store the currently displayed notification.
    // A null value means that no notification is currently visible.
    const [toast, setToast] = useState<ToastMessage | null>(null);

    // Display a notification with an optional action button.
    const showToast = useCallback(
        (message: string, type: ToastType = 'success', action?: ToastAction) => {
            // Store the notification details and generate an ID for this notification.
            setToast({ id: Date.now(), message, type, action });
        },
        [],
    );

    // Remove the currently displayed notification.
    const hideToast = useCallback(() => {
        setToast(null);
    }, []);

    // Create the context value containing the notification functions.
    const contextValue = useMemo(
        () => ({
            showToast,
            hideToast,
        }),
        [showToast, hideToast],
    );

    // Automatically dismiss the notification five seconds after it appears.
    useEffect(() => {
        // Do not start a timer when there is no notification to display.
        if (!toast) return;

        // Schedule the notification to disappear after five seconds.
        const timer = window.setTimeout(() => {
            setToast(null);
        }, 5000);

        // Clear the timer if the notification changes or the component unmounts.
        return () => window.clearTimeout(timer);
    }, [toast]);

    // Find an open HTML dialog so the notification can be rendered inside it when necessary.
    const openDialog =
        typeof document !== 'undefined' ? document.querySelector('dialog[open]') : null;

    return (
        <ToastContext.Provider value={contextValue}>
            {children}
            {toast &&
                (openDialog ? (
                    // Render the notification inside the open dialog using a React portal.
                    createPortal(
                        <div className="toast-container">
                            <ToastMessageDisplay
                                key={toast.id}
                                message={toast.message}
                                type={toast.type}
                                actionLabel={toast.action?.label}
                                onAction={toast.action?.onClick}
                                onClose={hideToast}
                            />
                        </div>,
                        openDialog,
                    )
                ) : (
                    // Render the notification normally when no dialog is open.
                    <div className="toast-container">
                        <ToastMessageDisplay
                            key={toast.id}
                            message={toast.message}
                            type={toast.type}
                            actionLabel={toast.action?.label}
                            onAction={toast.action?.onClick}
                            onClose={hideToast}
                        />
                    </div>
                ))}
        </ToastContext.Provider>
    );
}

// Custom hook that allows components to access the shared notification functions.
// eslint-disable-next-line react-refresh/only-export-components
export function useToast(): ToastContextType {
    const context = useContext(ToastContext);

    // Prevent the hook from being used outside ToastProvider.
    if (!context) {
        throw new Error('useToast must be used within a ToastProvider');
    }

    return context;
}

// Import the reusable component responsible for displaying notification content.
import ToastMessageDisplay from '../components/ui/Toast';
