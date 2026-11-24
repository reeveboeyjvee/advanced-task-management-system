import { useState } from 'react';
import {
    getProjectDataExport,
    getProjectDataCsv,
    importProjectData,
    importProjectDataCsv,
} from '../api/importExportApi';
import '../styles/ImportExportPage.css';
import { useAppStatus } from '../state/StateContext';
import { addAuditLog } from '../api/auditApi';

type FeedbackType = 'success' | 'error';

export default function ImportExportPage() {
    const { refreshData } = useAppStatus();

    // Store the loading states for each export operation.
    const [isExportingJson, setIsExportingJson] = useState(false);
    const [isExportingCsv, setIsExportingCsv] = useState(false);
    const [exportMessage, setExportMessage] = useState('');
    const [exportMessageType, setExportMessageType] = useState<FeedbackType>('success');

    // Store the selected JSON file and its validation state.
    const [selectedJsonFile, setSelectedJsonFile] = useState<File | null>(null);
    const [isValidatingJson, setIsValidatingJson] = useState(false);
    const [importMessage, setImportMessage] = useState('');
    const [importMessageType, setImportMessageType] = useState<FeedbackType>('success');

    // Store the selected CSV file and its validation state.
    const [selectedCsvFile, setSelectedCsvFile] = useState<File | null>(null);
    const [isValidatingCsv, setIsValidatingCsv] = useState(false);
    const [csvImportMessage, setCsvImportMessage] = useState('');
    const [csvImportMessageType, setCsvImportMessageType] = useState<FeedbackType>('success');

    // Handle exporting project data as a JSON file.
    async function handleExportJson() {
        setIsExportingJson(true);
        setExportMessage('');
        setExportMessageType('success');

        try {
            // Retrieve all project records and their related data from Supabase.
            const exportData = await getProjectDataExport();

            // Convert the JavaScript object into formatted JSON text.
            const jsonContent = JSON.stringify(exportData, null, 2);

            // Prepare the JSON content as a downloadable file.
            const blob = new Blob([jsonContent], { type: 'application/json' });
            const downloadUrl = URL.createObjectURL(blob);
            const link = document.createElement('a');

            link.href = downloadUrl;

            // Set the downloaded filename using the current date.
            link.download = `task-management-export-${new Date().toISOString().slice(0, 10)}.json`;

            // Trigger the browser download.
            document.body.appendChild(link);
            link.click();
            link.remove();

            // Release the temporary URL.
            URL.revokeObjectURL(downloadUrl);

            // Record the successful JSON export.
            try {
                await addAuditLog({
                    entity: 'export',
                    entityId: crypto.randomUUID(),
                    action: 'created',
                    changes: {
                        format: {
                            old: null,
                            new: 'JSON',
                        },
                        fileName: {
                            old: null,
                            new: link.download,
                        },
                    },
                });
            } catch (auditError) {
                // Do not treat a successful download as a failed export.
                console.error('JSON export audit logging failed:', auditError);
            }

            setExportMessage('JSON export downloaded successfully.');
        } catch (error) {
            setExportMessageType('error');

            console.error('JSON export failed:', error);

            setExportMessage(
                error instanceof Error
                    ? `JSON export failed: ${error.message}`
                    : 'Unable to export project data.',
            );
        } finally {
            setIsExportingJson(false);
        }
    }

    // Handle exporting project data as a CSV file.
    async function handleExportCsv() {
        setIsExportingCsv(true);
        setExportMessage('');
        setExportMessageType('success');

        try {
            // Retrieve the task data already converted into CSV format.
            const csvContent = await getProjectDataCsv();

            // The UTF-8 BOM helps spreadsheet applications recognise UTF-8 encoding.
            const blob = new Blob(['\uFEFF', csvContent], { type: 'text/csv;charset=utf-8;' });

            // Generate a temporary download URL for the CSV file.
            const downloadUrl = URL.createObjectURL(blob);
            const link = document.createElement('a');

            link.href = downloadUrl;
            link.download = `task-management-export-${new Date().toISOString().slice(0, 10)}.csv`;

            // Trigger the browser download.
            document.body.appendChild(link);
            link.click();
            link.remove();

            // Release the temporary URL.
            URL.revokeObjectURL(downloadUrl);

            // Record the successful CSV export.
            try {
                await addAuditLog({
                    entity: 'export',
                    entityId: crypto.randomUUID(),
                    action: 'created',
                    changes: {
                        format: {
                            old: null,
                            new: 'CSV',
                        },
                        fileName: {
                            old: null,
                            new: link.download,
                        },
                    },
                });
            } catch (auditError) {
                // Do not treat a successful download as a failed export.
                console.error('CSV export audit logging failed:', auditError);
            }

            setExportMessage('CSV export downloaded successfully.');
        } catch (error) {
            setExportMessageType('error');

            console.error('CSV export failed:', error);

            setExportMessage(
                error instanceof Error
                    ? `CSV export failed: ${error.message}`
                    : 'Unable to export project data.',
            );
        } finally {
            setIsExportingCsv(false);
        }
    }

    // Handle changes when the user selects a JSON file.
    function handleJsonFileChange(event: React.ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0] ?? null;

        setSelectedJsonFile(file);

        // Clear the previous validation message.
        setImportMessage('');
        setImportMessageType('success');
    }

    // Handle changes when the user selects a CSV file.
    function handleCsvFileChange(event: React.ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0] ?? null;

        setSelectedCsvFile(file);

        // Clear the previous validation message.
        setCsvImportMessage('');
        setCsvImportMessageType('success');
    }

    // Handle importing the selected JSON file into Supabase.
    async function handleImportJson() {
        if (!selectedJsonFile) return;

        setIsValidatingJson(true);
        setImportMessage('');
        setImportMessageType('success');

        try {
            // Read the selected JSON file as text.
            const jsonContent = await selectedJsonFile.text();

            // Validate the JSON data and import it through the database RPC.
            const result = await importProjectData(jsonContent, selectedJsonFile.name);

            // Refresh shared application data after a successful import.
            await refreshData();

            setImportMessage(
                `Import successful. Projects: ${result.projects}, sections: ${result.sections}, tags: ${result.tags}, tasks: ${result.tasks}, task-tag assignments: ${result.taskTags}, task dependencies: ${result.taskDependencies}.`,
            );
        } catch (error) {
            setImportMessageType('error');

            console.error('JSON import failed:', error);

            if (typeof error === 'object' && error !== null) {
                const errorDetails = error as Record<string, unknown>;

                setImportMessage(
                    String(
                        errorDetails.message ??
                            errorDetails.details ??
                            JSON.stringify(errorDetails),
                    ),
                );
            } else {
                setImportMessage(String(error));
            }
        } finally {
            setIsValidatingJson(false);
        }
    }

    // Handle importing the selected CSV file into Supabase.
    async function handleImportCsv() {
        if (!selectedCsvFile) return;

        setIsValidatingCsv(true);
        setCsvImportMessage('');
        setCsvImportMessageType('success');

        try {
            // Read the selected CSV file as text.
            const csvContent = await selectedCsvFile.text();

            // Validate the CSV data and import it through the database RPC.
            const result = await importProjectDataCsv(csvContent, selectedCsvFile.name);

            // Refresh shared application data after a successful import.
            await refreshData();

            setCsvImportMessage(
                `CSV import successful. Tasks: ${result.tasks}, task-tag assignments: ${result.taskTags}, task dependencies: ${result.taskDependencies}.`,
            );
        } catch (error) {
            setCsvImportMessageType('error');

            console.error('CSV import failed:', error);

            if (typeof error === 'object' && error !== null) {
                const errorDetails = error as Record<string, unknown>;

                setCsvImportMessage(
                    String(
                        errorDetails.message ??
                            errorDetails.details ??
                            JSON.stringify(errorDetails),
                    ),
                );
            } else {
                setCsvImportMessage(String(error));
            }
        } finally {
            setIsValidatingCsv(false);
        }
    }

    return (
        <div className="import-export-page">
            <div className="import-export-header">
                <div>
                    <h1>Import and Export</h1>
                    <p>Export your project data or import JSON and CSV files.</p>
                </div>
            </div>
            <div className="import-export-content">
                <section className="import-export-card">
                    <div className="import-export-card-header">
                        <h2>Import project data</h2>
                        <p>
                            Select a JSON or CSV export file to validate and import its records into
                            the database.
                        </p>
                    </div>
                    <div className="import-export-file">
                        <label htmlFor="import-export-file">Choose a JSON file</label>
                        <input
                            id="import-export-file"
                            type="file"
                            accept=".json,application/json"
                            onChange={handleJsonFileChange}
                            disabled={isValidatingJson}
                        />
                    </div>
                    {selectedJsonFile && (
                        <p className="import-export-note">Selected file: {selectedJsonFile.name}</p>
                    )}
                    <p className="import-export-note">
                        The selected JSON file will be validated before its records are imported
                        into the database.
                    </p>
                    <button
                        type="button"
                        onClick={handleImportJson}
                        disabled={!selectedJsonFile || isValidatingJson}
                    >
                        {isValidatingJson ? 'Importing...' : 'Import JSON'}
                    </button>
                    {importMessage && (
                        <p
                            className={`import-export-message ${importMessageType}`}
                            role={importMessageType === 'error' ? 'alert' : 'status'}
                        >
                            {importMessage}
                        </p>
                    )}
                    <div className="import-export-file">
                        <label htmlFor="import-export-csv-file">Choose a CSV file</label>
                        <input
                            id="import-export-csv-file"
                            type="file"
                            accept=".csv,text/csv"
                            onChange={handleCsvFileChange}
                            disabled={isValidatingCsv}
                        />
                    </div>
                    {selectedCsvFile && (
                        <p className="import-export-note">Selected file: {selectedCsvFile.name}</p>
                    )}
                    <p className="import-export-note">
                        The selected CSV file will be validated before its tasks, tag assignments
                        and dependencies are imported into the database.
                    </p>
                    <button
                        type="button"
                        onClick={handleImportCsv}
                        disabled={!selectedCsvFile || isValidatingCsv}
                    >
                        {isValidatingCsv ? 'Importing...' : 'Import CSV'}
                    </button>
                    {csvImportMessage && (
                        <p
                            className={`import-export-message ${csvImportMessageType}`}
                            role={csvImportMessageType === 'error' ? 'alert' : 'status'}
                        >
                            {csvImportMessage}
                        </p>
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
                    {exportMessage && (
                        <p
                            className={`import-export-message ${exportMessageType}`}
                            role={exportMessageType === 'error' ? 'alert' : 'status'}
                        >
                            {exportMessage}
                        </p>
                    )}
                </section>
            </div>
        </div>
    );
}
