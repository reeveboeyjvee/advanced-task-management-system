import type { ToastType } from '../../state/ToastContext';

interface ToastProps {
    message: string;
    type: ToastType;
    onClose: () => void;
    actionLabel?: string;
    onAction?: () => void;
}

// Reusable notification component.
function Toast({ message, type, onClose, actionLabel, onAction }: ToastProps) {
    return (
        <div className={`toast toast-${type}`} role={type === 'error' ? 'alert' : 'status'}>
            <span className="toast-message">{message}</span>
            <div className="toast-controls">
                {actionLabel && onAction && (
                    <button type="button" className="toast-action" onClick={onAction}>
                        {actionLabel}
                    </button>
                )}
                <button
                    type="button"
                    className="toast-close"
                    onClick={onClose}
                    aria-label="Close notification"
                >
                    ×
                </button>
            </div>
        </div>
    );
}

export default Toast;
