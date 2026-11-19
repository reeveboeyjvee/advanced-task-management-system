import { useState } from 'react';
import type { SavedView } from '../../types/savedView';

// These are the values and functions the menu receives from ListPage.
interface SavedViewsMenuProps {
    savedViews: SavedView[];
    onSelectView: (view: SavedView) => void;
    onOpenSaveDialog: () => void;
    onRenameView: (view: SavedView) => void;
    onEditView: (view: SavedView) => void;
    onDeleteView: (view: SavedView) => void;
}

// Displays the saved views and their management actions.
function SavedViewsMenu({
    savedViews,
    onSelectView,
    onOpenSaveDialog,
    onRenameView,
    onEditView,
    onDeleteView,
}: SavedViewsMenuProps) {
    // Controls whether the saved views dropdown is open.
    const [isOpen, setIsOpen] = useState(false);

    return (
        <div className="saved-views-menu">
            {/* Main buttons */}
            <div className="saved-views-toolbar">
                <button
                    type="button"
                    className="saved-views-toggle"
                    onClick={() => setIsOpen(!isOpen)}
                    aria-expanded={isOpen}
                >
                    My saved views ({savedViews.length})<span>{isOpen ? '▲' : '▼'}</span>
                </button>
                <button
                    type="button"
                    className="saved-views-save-button"
                    onClick={onOpenSaveDialog}
                >
                    + Save current view
                </button>
            </div>

            {/* Dropdown content */}
            {isOpen && (
                <div className="saved-views-list">
                    {savedViews.length === 0 ? (
                        <p className="saved-views-empty">No saved views yet.</p>
                    ) : (
                        savedViews.map((view) => (
                            <div key={view.id} className="saved-view-item">
                                <button
                                    type="button"
                                    className="saved-view-apply"
                                    onClick={() => onSelectView(view)}
                                >
                                    {view.name}
                                </button>

                                <div className="saved-view-actions">
                                    <button type="button" onClick={() => onRenameView(view)}>
                                        Rename
                                    </button>
                                    <button type="button" onClick={() => onEditView(view)}>
                                        Edit
                                    </button>
                                    <button 
                                        type="button" 
                                        className="saved-view-delete" 
                                        onClick={() => onDeleteView(view)}
                                    >
                                        Delete
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            )}
        </div>
    );
}

export default SavedViewsMenu;
