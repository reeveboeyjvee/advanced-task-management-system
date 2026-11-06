import { fireEvent, render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import Toast from './Toast';

describe('Toast component', () => {
    it('should display the notification message', () => {
        render(<Toast message="Task saved successfully" type="success" onClose={() => {}} />);
        expect(screen.getByText('Task saved successfully')).toBeInTheDocument();
    });

    it('should use alert role for error notifications', () => {
        render(<Toast message="Something went wrong" type="error" onClose={() => {}} />);
        expect(screen.getByRole('alert')).toBeInTheDocument();
    });

    it('should call onClose when the close button is clicked', () => {
        const handleClose = vi.fn();
        render(<Toast message="Task saved" type="success" onClose={handleClose} />);
        fireEvent.click(screen.getByRole('button', { name: 'Close notification' }));
        expect(handleClose).toHaveBeenCalledOnce();
    });

    it('should display the action button when action props are provided', () => {
        render(
            <Toast
                message="Task archived"
                type="success"
                onClose={() => {}}
                actionLabel="Undo"
                onAction={() => {}}
            />,
        );
        expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument();
    });

    it('should call onAction when the action button is clicked', () => {
        const handleAction = vi.fn();
        render(
            <Toast
                message="Task archived"
                type="success"
                onClose={() => {}}
                actionLabel="Undo"
                onAction={handleAction}
            />,
        );
        fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
        expect(handleAction).toHaveBeenCalledOnce();
    });
});
