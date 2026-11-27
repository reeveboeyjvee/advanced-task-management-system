import KanbanBoard from '../features/board/KanbanBoard';

// Display the Kanban Board page.
export default function BoardPage() {
    return (
        // PageArea already renders <main className="page-area">, so this wrapper must use
        // its own class name. Reusing "page-area" here would add the page padding twice.
        <div className="board-page">
            <div className="board-heading">
                <h1 className="board-page-title">Board</h1>
                <p>Move tasks across statuses.</p>

                <ul className="board-tips">
                    <li>
                        Click or tap a task card, or press Enter or Space while focused on it, to
                        edit the task.
                    </li>
                    <li>
                        To move a task, click and hold or tap and hold the six-dot drag handle.
                        Alternatively, focus the handle and press Enter or Space to start moving the
                        task, use the arrow keys to choose another status column, then press Enter
                        or Space to drop it.
                    </li>
                </ul>
            </div>

            <KanbanBoard />
        </div>
    );
}
