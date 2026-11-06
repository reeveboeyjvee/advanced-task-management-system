import { useState } from 'react';

function GlobalSearch() {
    // Store the text entered by the user and the initial value is an empty string
    const [search, setSearch] = useState<string>('');

    return (
        <div className="global-search">
            <input
                type="text"
                placeholder="Search by task title or description"
                id="global-search-input"
                name="global-search-input"
                value={search} // Displays the current search state
                onChange={(e) =>
                    setSearch(e.target.value)
                } /* Updates the search state whenever input changes */
            />
        </div>
    );
}

export default GlobalSearch;
