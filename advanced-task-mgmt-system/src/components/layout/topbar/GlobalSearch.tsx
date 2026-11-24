import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useGlobalSearch } from '../../../hooks/useGlobalSearch';
import type { GlobalSearchCategory } from '../../../types/globalSearch';
import '../../../styles/GlobalSearch.css';

export default function GlobalSearch() {
    // Store the text entered by the user.
    const [search, setSearch] = useState<string>('');

    // Retrieve the navigation function from React Router.
    const navigate = useNavigate();

    // Retrieve matching records from the global search hook.
    const { results, isLoading, error } = useGlobalSearch(search);

    // Define the categories used to organise search results.
    const categories: GlobalSearchCategory[] = [
        'Project',
        'Task',
        'Subtask',
        'Section',
        'Tag',
        'User',
        'Dependency',
        'Comment',
        'Activity',
        'Page',
    ];

    // Group matching results according to their category.
    const groupedResults = useMemo(() => {
        return categories
            .map((category) => ({
                category,
                results: results.filter((result) => result.category === category),
            }))
            .filter((group) => group.results.length > 0);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [results]);

    // Highlight the matching keyword within a search result.
    function highlightKeyword(text: string, keyword: string) {
        const trimmedKeyword = keyword.trim();

        if (!trimmedKeyword) return text;

        const escapedKeyword = trimmedKeyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

        const parts = text.split(new RegExp(`(${escapedKeyword})`, 'gi'));

        return parts.map((part, index) =>
            part.toLowerCase() === trimmedKeyword.toLowerCase() ? (
                <mark key={index}>{part}</mark>
            ) : (
                part
            ),
        );
    }

    // Navigate to the selected result and clear the search input.
    function handleResultClick(path: string) {
        navigate(path);
        setSearch('');
    }

    return (
        <div className="global-search">
            <input
                type="text"
                placeholder="Search anything..."
                id="global-search-input"
                name="global-search-input"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
            />
            {search.length > 0 && (
                <button
                    type="button"
                    className="global-search-clear"
                    onClick={() => setSearch('')}
                    aria-label="Clear search"
                >
                    ×
                </button>
            )}
            {/* Display search results when a keyword is entered. */}
            {search.trim() && (
                <div className="global-search-results">
                    {isLoading ? (
                        <p className="global-search-empty">Loading search results...</p>
                    ) : error ? (
                        <p className="global-search-empty">Unable to load search results.</p>
                    ) : groupedResults.length > 0 ? (
                        groupedResults.map((group) => (
                            <div key={group.category} className="global-search-group">
                                {/* Display the category heading. */}
                                <p className="global-search-category">
                                    {group.category === 'Activity'
                                        ? 'Audit History'
                                        : `${group.category}s`}
                                </p>
                                {/* Display matching records in this category. */}
                                {group.results.map((result) => (
                                    <button
                                        key={`${result.category}-${result.id}`}
                                        type="button"
                                        className="global-search-result"
                                        onClick={() => handleResultClick(result.path)}
                                    >
                                        <span>{highlightKeyword(result.title, search)}</span>
                                        {result.description && (
                                            <span>
                                                {highlightKeyword(result.description, search)}
                                            </span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        ))
                    ) : (
                        <p className="global-search-empty">No matching results found.</p>
                    )}
                </div>
            )}
        </div>
    );
}
