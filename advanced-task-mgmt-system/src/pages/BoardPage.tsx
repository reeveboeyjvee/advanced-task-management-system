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
                    <li>Click/Tap any task card to edit it.</li>
                    <li>
                        Click/Tap and hold the 6-dot button on any task card to drag and drop it to
                        another status column.
                    </li>
                </ul>
            </div>

            <KanbanBoard />
        </div>
    );
}
