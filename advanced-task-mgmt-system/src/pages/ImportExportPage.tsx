import { useState } from 'react';
import { getProjectDataExport, getProjectDataCsv, validateProjectDataJson, 
    validateProjectDataCsv
 } from '../api/importExportApi';
import '../styles/ImportExportPage.css';

export default function ImportExportPage() {
    // Store the loading states for each export operation.
    // useState() allows React to update the interface when these values change.
    // Separate states allow the JSON and CSV buttons to display their own progress.
    const [isExportingJson, setIsExportingJson] = useState(false);
    const [isExportingCsv, setIsExportingCsv] = useState(false);
    const [exportMessage, setExportMessage] = useState('');

    // Store the selected JSON file and its validation state.
    // File | null means the state can contain a selected file or null
    // when the user has not selected a file.
    const [selectedJsonFile, setSelectedJsonFile] = useState<File | null>(null);
    const [isValidatingJson, setIsValidatingJson] = useState(false);
    const [importMessage, setImportMessage] = useState('');

    // Store the selected CSV file and its validation state.
    const [selectedCsvFile, setSelectedCsvFile] = useState<File | null>(null);
    const [isValidatingCsv, setIsValidatingCsv] = useState(false);
    const [csvImportMessage, setCsvImportMessage] = useState('');

    // Handle exporting project data as a JSON file.
    async function handleExportJson() {
        // Show the loading state and clear any previous export message.
        setIsExportingJson(true);
        setExportMessage('');

        try {
            // Retrieve all project records and their related data from Supabase.
            const exportData = await getProjectDataExport();

            // Convert the JavaScript object into formatted JSON text.
            // JSON.stringify() converts an object into a JSON string.
            // The third argument (2) adds indentation to make the file easier to read.
            const jsonContent = JSON.stringify(exportData, null, 2);

            // Blob represents file-like data in the browser.
            // It allows the generated JSON content to be prepared for downloading.
            const blob = new Blob([jsonContent], { type: 'application/json' });

            // Create a temporary URL that points to the generated file.
            const downloadUrl = URL.createObjectURL(blob);

            // Create an anchor element to trigger the browser download.
            const link = document.createElement('a');

            link.href = downloadUrl;

            // Set the downloaded filename using the current date.
            // toISOString() provides a consistent date format.
            // slice(0, 10) extracts only the YYYY-MM-DD portion.
            link.download = `task-management-export-${new Date().toISOString().slice(0, 10)}.json`;

            // Add the link to the document so it can be clicked programmatically.
            document.body.appendChild(link);
            link.click();

            // Remove the temporary link after triggering the download.
            link.remove();

            // Release the temporary URL to avoid keeping unnecessary browser resources.
            URL.revokeObjectURL(downloadUrl);

            setExportMessage('JSON export downloaded successfully.');
        } catch (error) {
            // Log the error for debugging and display a readable message to the user.
            console.error('JSON export failed:', error);

            // instanceof Error checks whether the caught value is an Error object.
            // This allows the application to display its error message safely.
            setExportMessage(
                error instanceof Error
                    ? `JSON export failed: ${error.message}`
                    : 'Unable to export project data.'
            );
        } finally {
            // Reset the loading state whether the export succeeds or fails.
            // finally always executes after try-catch finishes.
            setIsExportingJson(false);
        }
    }

    // Handle exporting project data as a CSV file.
    async function handleExportCsv() {
        setIsExportingCsv(true);
        setExportMessage('');

        try {
            // Retrieve the task data already converted into CSV format.
            const csvContent = await getProjectDataCsv();

            // Create a CSV file using Blob.
            //
            // The UTF-8 BOM (\uFEFF) helps spreadsheet applications such as
            // Microsoft Excel recognise the file's UTF-8 character encoding.
            const blob = new Blob(['\uFEFF', csvContent], {
                type: 'text/csv;charset=utf-8;'
            });

            // Generate a temporary download URL for the CSV file.
            const downloadUrl = URL.createObjectURL(blob);
            const link = document.createElement('a');

            link.href = downloadUrl;
            link.download = `task-management-export-${new Date().toISOString().slice(0, 10)}.csv`;

            // Trigger the browser download and remove the temporary link.
            document.body.appendChild(link);
            link.click();
            link.remove();

            // Release the temporary URL after the download has been triggered.
            URL.revokeObjectURL(downloadUrl);

            setExportMessage('CSV export downloaded successfully.');
        } catch (error) {
            console.error('CSV export failed:', error);

            setExportMessage(
                error instanceof Error
                    ? `CSV export failed: ${error.message}`
                    : 'Unable to export project data.'
            );
        } finally {
            setIsExportingCsv(false);
        }
    }

    // Handle changes when the user selects a JSON file.
    // React.ChangeEvent<HTMLInputElement> describes the change event
    // generated by an HTML input element.
    function handleJsonFileChange(event: React.ChangeEvent<HTMLInputElement>) {
        // Retrieve the first selected file.
        // The optional chaining operator (?.) safely handles an empty file selection.
        // The nullish coalescing operator (??) provides null when no file exists.
        const file = event.target.files?.[0] ?? null;

        setSelectedJsonFile(file);

        // Clear the previous validation message when a new file is selected.
        setImportMessage('');
    }

    // Handle changes when the user selects a CSV file.
    function handleCsvFileChange(event: React.ChangeEvent<HTMLInputElement>) {
        // Retrieve the first selected file or null when no file is selected.
        const file = event.target.files?.[0] ?? null;

        setSelectedCsvFile(file);

        // Clear the previous validation message when a new file is selected.
        setCsvImportMessage('');
    }

    // Handle validation of the selected JSON file.
    async function handleValidateJson() {
        // Stop if the user has not selected a file.
        if (!selectedJsonFile) return;

        setIsValidatingJson(true);
        setImportMessage('');

        try {
            // Read the selected file's contents as text.
            // File.text() is an asynchronous browser API that returns a Promise<string>.
            const jsonContent = await selectedJsonFile.text();

            // Validate the JSON structure and individual record fields.
            // This checks the file without inserting or modifying database records.
            validateProjectDataJson(jsonContent);

            setImportMessage('JSON validation successful. No records have been imported.');
        } catch (error) {
            // Handle file reading or JSON validation errors.
            console.error('JSON validation failed:', error);

            setImportMessage(
                error instanceof Error
                    ? error.message
                    : 'Unable to validate the selected JSON file.'
            );
        } finally {
            // Reset the validation loading state after the operation finishes.
            setIsValidatingJson(false);
        }
    }

    // Handle validation of the selected CSV file.
    async function handleValidateCsv() {
        if (!selectedCsvFile) return;

        setIsValidatingCsv(true);
        setCsvImportMessage('');

        try {
            // Read the selected CSV file as text.
            const csvContent = await selectedCsvFile.text();

            // Parse the CSV rows and validate their headers and field values.
            // The returned records are kept in memory; no database records are changed.
            const validatedRows = validateProjectDataCsv(csvContent);

            setCsvImportMessage(
                `CSV validation successful. ${validatedRows.length} task record(s) validated. No records have been imported.`
            );
        } catch (error) {
            // Handle file reading or CSV validation errors.
            console.error('CSV validation failed:', error);

            setCsvImportMessage(
                error instanceof Error
                    ? error.message
                    : 'Unable to validate the selected CSV file.'
            );
        } finally {
            // Reset the validation loading state after the operation finishes.
            setIsValidatingCsv(false);
        }
    }

    return (
        <div className="import-export-page">
            <div className="import-export-header">
                <div>
                    <h1>Import and Export</h1>
                    <p>Export your project data or validate JSON and CSV files before importing.</p>
                </div>
            </div>
            <div className="import-export-content">
                <section className="import-export-card">
                    <div className="import-export-card-header">
                        <h2>Import project data</h2>
                        <p>
                            Select a JSON or CSV export file to validate its structure and contents 
                            before importing.
                        </p>
                    </div>
                    <div className="import-export-file">
                        <label htmlFor="import-export-file">Choose a JSON file</label>
                        <input
                            id="import-export-file"
                            type="file"
                            // Restrict the file picker to JSON files.
                            accept=".json,application/json"
                            onChange={handleJsonFileChange}
                            disabled={isValidatingJson}
                        />
                    </div>
                    {selectedJsonFile && (
                        <p className="import-export-note">Selected file: {selectedJsonFile.name}</p>
                    )}
                    <p className="import-export-note">
                        Validation checks the JSON structure and supported
                        field values. No database records are changed.
                    </p>
                    <button
                        type="button"
                        onClick={handleValidateJson}
                        // Require a selected file and prevent repeated validation clicks.
                        disabled={!selectedJsonFile || isValidatingJson}
                    >
                        {isValidatingJson ? 'Validating...' : 'Validate JSON'}
                    </button>
                    {importMessage && (
                        <p className="import-export-note" role="status">{importMessage}</p>
                    )}
                    <div className="import-export-file">
                        <label htmlFor="import-export-csv-file">Choose a CSV file</label>
                        <input
                            id="import-export-csv-file"
                            type="file"
                            // Restrict the file picker to CSV files.
                            accept=".csv,text/csv"
                            onChange={handleCsvFileChange}
                            disabled={isValidatingCsv}
                        />
                    </div>
                    {selectedCsvFile && (
                        <p className="import-export-note">Selected file: {selectedCsvFile.name}</p>
                    )}
                    <p className="import-export-note">
                        CSV validation checks the column headers, row structure and supported
                        field values. No database records are changed.
                    </p>
                    <button
                        type="button"
                        onClick={handleValidateCsv}
                        // Require a selected file and prevent repeated validation clicks.
                        disabled={!selectedCsvFile || isValidatingCsv}
                    >
                        {isValidatingCsv ? 'Validating...' : 'Validate CSV'}
                    </button>
                    {csvImportMessage && (
                        <p className="import-export-note" role="status">{csvImportMessage}</p>
                    )}
                </section>
                <section className="import-export-card">
                    <div className="import-export-card-header">
                        <h2>Export project data</h2>
                        <p>Download your project data in JSON or CSV format.</p>
                    </div>
                    <div className="import-export-actions">
                        <button
                            type="button"
                            onClick={handleExportJson}
                            // Disable both export buttons while either export is running.
                            disabled={isExportingJson || isExportingCsv}
                        >
                            {isExportingJson ? 'Exporting...' : 'Export JSON'}
                        </button>
                        <button
                            type="button"
                            onClick={handleExportCsv}
                            disabled={isExportingJson || isExportingCsv}
                        >
                            {isExportingCsv ? 'Exporting...' : 'Export CSV'}
                        </button>
                    </div>
                    {exportMessage && <p className="import-export-note" role="status">{exportMessage}</p>}
                </section>
            </div>
        </div>
    )
}