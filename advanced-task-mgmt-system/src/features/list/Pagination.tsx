interface PaginationProps {
    currentPage: number;
    totalPages: number;
    totalTasks: number;
    tasksPerPage: number;
    onPageChange: (page: number) => void;
    onPageSizeChange: (size: number) => void;
}

const PAGE_SIZES = [5, 10, 25, 50];

// Summary text, Previous/Next buttons and the rows-per-page selector for the task list.
export default function Pagination({
    currentPage,
    totalPages,
    totalTasks,
    tasksPerPage,
    onPageChange,
    onPageSizeChange,
}: PaginationProps) {
    const firstShown = totalTasks === 0 ? 0 : (currentPage - 1) * tasksPerPage + 1;
    const lastShown = Math.min(currentPage * tasksPerPage, totalTasks);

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
                    ‹ Previous
                </button>
                <span className="task-pagination-info">
                    Page {currentPage} of {totalPages}
                </span>
                <button
                    type="button"
                    onClick={() => onPageChange(currentPage + 1)}
                    disabled={currentPage >= totalPages}
                >
                    Next ›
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
