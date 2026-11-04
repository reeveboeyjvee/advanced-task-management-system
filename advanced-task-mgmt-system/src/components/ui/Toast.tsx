import type { ToastType } from "../../state/ToastContext";

interface ToastProps {
    message: string;
    type: ToastType;
    onClose: () => void;
}

// Reusable notification component.
function Toast({message, type, onClose}: ToastProps) {
    return (
        <div
            className={`toast toast-${type}`}
            role={type === "error" ? "alert" : "status"}>
            <span>{message}</span>
            <button type="button" className="toast-close" onClick={onClose} 
            aria-label="Close notification">×</button>
        </div>
    );
}

export default Toast