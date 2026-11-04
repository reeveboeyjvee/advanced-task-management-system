import '../../../styles/PageArea.css'

// Provides a reusable main content container for displaying routed pages
function PageArea({children}: {children: React.ReactNode}) {

    return (
        <main className="page-area">
            {children}
        </main>
    )
}

export default PageArea