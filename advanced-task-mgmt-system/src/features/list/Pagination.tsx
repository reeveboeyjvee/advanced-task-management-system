import { useEffect, useState } from 'react';

interface PaginationProps {
    currentPage: number;
    totalPages: number;
    totalTasks: number;
    tasksPerPage: number;
    onPageChange: (page: number) => void;
    onPageSizeChange: (size: number) => void;
}

// Available page sizes for the task list.
const PAGE_SIZES = [5, 10, 25, 50];

// Displays the task count, page navigation and rows-per-page selector.
export default function Pagination({
    currentPage,
    totalPages,
    totalTasks,
    tasksPerPage,
    onPageChange,
    onPageSizeChange,
}: PaginationProps) {
    // Store the input as a string so users can temporarily enter an incomplete value.
    const [pageInput, setPageInput] = useState(String(currentPage));

    // Keep the input synchronized when the current page changes externally,
    // such as after navigating with the Previous or Next buttons.
    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setPageInput(String(currentPage));
    }, [currentPage]);

    // Calculate the first and last task numbers displayed on the current page.
    // Show zero when there are no tasks instead of displaying an invalid range.
    const firstShown = totalTasks === 0 ? 0 : (currentPage - 1) * tasksPerPage + 1;
    const lastShown = Math.min(currentPage * tasksPerPage, totalTasks);

    // Navigate only when the entered page number is a valid integer
    // within the available page range.
    function handlePageInput() {
        const page = Number(pageInput);

        if (pageInput.trim() === '' || !Number.isInteger(page) || page < 1 || page > totalPages) {
            // Restore the current page when the input is empty or invalid.
            setPageInput(String(currentPage));
            return;
        }

        onPageChange(page);
    }

    return (
        <div className="task-pagination-wrapper">
            <p className="task-pagination-summary">
                Showing {firstShown}–{lastShown} of {totalTasks} tasks · click a status to change
                it, or a row for details
            </p>
            <div className="task-pagination">
                <button
                    type="button"
                    onClick={() => onPageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                >
                    Previous
                </button>
                <span className="task-pagination-info">
                    Page
                    <input
                        type="number"
                        id="task-list-page"
                        name="task-list-page"
                        min={1}
                        max={totalPages}
                        value={pageInput}
                        disabled={totalPages === 0}
                        onChange={(e) => setPageInput(e.target.value)}
                        // Validate when the user leaves the input.
                        onBlur={handlePageInput}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                // Confirm the page number and move focus away from the input.
                                handlePageInput();
                                e.currentTarget.blur();
                            }
                        }}
                        aria-label="Page number"
                    />{' '}
                    of {totalPages}
                </span>
                <button
                    type="button"
                    onClick={() => onPageChange(currentPage + 1)}
                    disabled={currentPage >= totalPages}
                >
                    Next
                </button>
                {/* Allow users to choose how many tasks appear on each page. */}
                <span className="task-pagination-size">
                    <label htmlFor="tasks-per-page">Rows per page</label>
                    <select
                        id="tasks-per-page"
                        value={tasksPerPage}
                        onChange={(e) => onPageSizeChange(Number(e.target.value))}
                    >
                        {PAGE_SIZES.map((size) => (
                            <option key={size} value={size}>
                                {size}
                            </option>
                        ))}
                    </select>
                </span>
            </div>
        </div>
    );
}
