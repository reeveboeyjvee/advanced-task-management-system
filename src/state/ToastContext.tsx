import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

// Available notification types.
export type ToastType = "success" | "error" | "warning" | "info"

interface ToastMessage {
    id: number;
    message: string;
    type: ToastType;
}

interface ToastContextType {
    showToast: (message: string, type?: ToastType) => void;
    hideToast: () => void;
}

const ToastContext = createContext<ToastContextType | null>(null);

// ToastProvider manages notifications for the entire application.
export function ToastProvider({ children }: { children: ReactNode }) {
    const [toast, setToast] = useState<ToastMessage | null>(null);

    // Display a notification.
    function showToast(message: string, type: ToastType = "success") {
        setToast({
            id: Date.now(),
            message,
            type
        });
    }

    // Remove the current notification
    function hideToast() {
        setToast(null);
    }

    // Automatically dismiss the notification after 3 seconds
    useEffect(() => {
        if (!toast) return;

        const timer = window.setTimeout(() => {
            setToast(null);
        }, 3000);

        return () => window.clearTimeout(timer);
    }, [toast]);

    return (
        <ToastContext.Provider value={{ showToast, hideToast }}>
            {children}
            {toast && (
                <div className="toast-container">
                    <ToastMessageDisplay
                        key={toast.id}
                        message={toast.message}
                        type={toast.type}
                        onClose={hideToast}
                    />
                </div>
            )}
        </ToastContext.Provider>
    );
}

// Custom hook for accessing toast functions
// eslint-disable-next-line react-refresh/only-export-components
export function useToast(): ToastContextType {
    const context = useContext(ToastContext);

    if (!context) {
        throw new Error("useToast must be used within a ToastProvider");
    }

    return context;
}

// Import the reusable Toast component
import ToastMessageDisplay from "../components/ui/Toast"