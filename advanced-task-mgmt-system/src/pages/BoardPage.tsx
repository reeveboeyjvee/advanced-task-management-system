import KanbanBoard from '../features/board/KanbanBoard';

// Display the Kanban Board page.
export default function BoardPage() {
    return (
        // PageArea already renders <main className="page-area">, so this wrapper must use
        // its own class name. Reusing "page-area" here would add the page padding twice.
        <div className="board-page">
            {/* 
                The page heading identifies the current workspace view.

                KanbanBoard is rendered as a child component so that
                the board layout and page layout remain separate responsibilities.
            */}
            <h1>Board</h1>
            <p>Move work across statuses.</p>
            <KanbanBoard />
        </div>
    )
}
