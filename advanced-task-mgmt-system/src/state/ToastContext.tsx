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

// Available notification types.
export type ToastType = 'success' | 'error' | 'warning' | 'info';

interface ToastAction {
    label: string;
    onClick: () => void;
}

interface ToastMessage {
    id: number;
    message: string;
    type: ToastType;
    action?: ToastAction;
}

interface ToastContextType {
    showToast: (message: string, type?: ToastType, action?: ToastAction) => void;
    hideToast: () => void;
}

const ToastContext = createContext<ToastContextType | null>(null);

// ToastProvider manages notifications for the entire application.
export function ToastProvider({ children }: { children: ReactNode }) {
    const [toast, setToast] = useState<ToastMessage | null>(null);

    // Display a notification with an optional action button.
    const showToast = useCallback(
        (message: string, type: ToastType = 'success', action?: ToastAction) => {
            setToast({ id: Date.now(), message, type, action });
        },
        [],
    );

    // Remove the current notification.
    const hideToast = useCallback(() => {
        setToast(null);
    }, []);

    const contextValue = useMemo(
        () => ({
            showToast,
            hideToast,
        }),
        [showToast, hideToast],
    );

    // Automatically dismiss the notification after 5 seconds.
    useEffect(() => {
        if (!toast) return;

        const timer = window.setTimeout(() => {
            setToast(null);
        }, 5000);

        return () => window.clearTimeout(timer);
    }, [toast]);

    const openDialog =
        typeof document !== 'undefined' ? document.querySelector('dialog[open]') : null;

    return (
        <ToastContext.Provider value={contextValue}>
            {children}
            {toast &&
                (openDialog ? (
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

// Custom hook for accessing toast functions.
// eslint-disable-next-line react-refresh/only-export-components
export function useToast(): ToastContextType {
    const context = useContext(ToastContext);

    if (!context) {
        throw new Error('useToast must be used within a ToastProvider');
    }

    return context;
}

// Import the reusable Toast component.
import ToastMessageDisplay from '../components/ui/Toast';
