# AI Usage Log

## 1. Purpose of AI Usage
AI tools were used as development assistants throughout the development
of the Advanced Task Management System.

They were used to help understand programming concepts, explore
implementation approaches, troubleshoot errors, review code, improve
code organization and prepare technical documentation.

The development process remained independently managed. I was
responsible for understanding the requirements, making implementation
decisions, reviewing suggested solutions, integrating code and verifying
the completed functionality.

AI-generated suggestions were not automatically accepted. They were
reviewed, adapted to the existing project structure and tested before
being considered part of the implementation.

## 2. AI Tools Used
| AI Tool | Purpose |
|---|---|
| **ChatGPT** | Programming guidance, code explanations, debugging, implementation planning, approach reviews and documentation assistance. |
| **GitHub Copilot** | Coding assistance and code suggestions within the development environment. |
| **Claude** | Exploring coding approaches, understanding code and troubleshooting development problems, where used. |
| **Google Gemini** | Research assistance, programming explanations and exploring possible solutions, where used. |

*Only retain the AI tools that were actually used during the project.*

## 3. Development Activities
| Development Area | How AI Tools Assisted |
|---|---|
| **React and TypeScript** | Understanding React components, hooks, state management and TypeScript types. |
| **Supabase Integration** | Getting guidance on authentication, database operations, data fetching and persistence. |
| **Task Management** | Exploring implementation approaches for tasks, projects, subtasks, tags and dependencies. |
| **List View** | Implementing task tables, sorting, searching, filtering and grouping. |
| **Saved Views** | Understanding how to save, edit, rename and delete views with their selected preferences. |
| **Global Search** | Exploring and troubleshooting application-wide search functionality. |
| **Kanban Board** | Understanding drag-and-drop integration, task status updates, dependency validation and keyboard accessibility. |
| **Calendar View** | Understanding FullCalendar integration, date handling, calendar navigation, drag-and-drop rescheduling and error handling. |
| **Dashboard** | Planning task statistics, completion indicators, overdue and upcoming summaries, project progress, Recharts visualisations, responsive chart layouts and shared-state verification. |
| **UI and Styling** | Debugging CSS issues and improving responsive layouts and theme consistency. |
| **Code Organization** | Improving the separation of components, API functions, types and business logic. |
| **Automated Testing** | Setting up the testing environment and writing component tests. |
| **Documentation** | Preparing technical documentation and recording development decisions. |
| **Import and Export** | Implementing JSON and CSV export, file validation, relationship and duplicate checks, atomic database imports, error handling and application state refresh. |
| **Notifications** | Implementing in-app notifications for task assignments, task changes and deadlines; configuring database triggers, duplicate prevention, unread counts, notification management, deadline processing, automated tests and user feedback. |
| **Performance Optimization** | Reviewing and optimizing List View, Dashboard, Timeline View, Supabase queries, React rendering, shared application contexts and Calendar View to reduce unnecessary calculations, data retrieval and component re-renders. |

## 4. Problems, Questions Asked and AI Assistance

AI assistance was mainly used when I encountered unfamiliar concepts,
implementation difficulties or unexpected application behaviour.

I provided relevant code, error messages and implementation context when
seeking help. I reviewed the suggested approaches, tried suitable
changes and checked the results before deciding whether to use them.

The following records describe important development discussions and
problem-solving experiences. Questions are summarised rather than
presented as exact chat quotations.

### 4.1 Task Form and Data Persistence
**AI Tool:** GitHub Copilot and ChatGPT

**Important questions:**
-   Why were changes made in the task form not consistently saved?
-   How should form submission and database updates be handled?
-   How can I verify that task changes persist after refreshing the
    application?

**Problem encountered:**
Changes made through the task form were not consistently reflected in
the saved data.

**Solutions attempted:**
-   Reviewed the task form submission logic and related data operations.
-   Used AI suggestions to investigate possible causes.
-   Reviewed and integrated suitable changes.
-   Checked TypeScript diagnostics and tested the form behaviour.

**Outcome:**
The implementation was reviewed and tested to verify the task form
behaviour and data persistence.

**Lesson learned:**
Form submission involves more than collecting input values. The
application must also handle validation, database operations and updates
to the shared application state correctly.

### 4.2 List View: Searching, Filtering, Sorting and Grouping
**AI Tool:** ChatGPT

**Important questions:**
-   How should multiple filters work together without interfering with
    one another?
-   How can tasks be grouped by different properties while keeping the
    displayed data consistent?
-   How should search, sorting and filtering be organised to avoid
    unnecessary complexity?

**Problems encountered:**
-   Combining multiple filters required careful handling of the selected
    conditions.
-   Grouping tasks by different properties introduced additional data
    organization requirements.
-   Changes to one part of the List View needed to remain consistent
    with the other view settings.

**Solutions attempted:**
-   Reviewed the existing task data and filtering logic.
-   Implemented and adjusted the search, filtering, sorting and grouping
    behaviour in smaller steps.
-   Tested individual filters and combinations of filters.
-   Checked that grouped results displayed the expected tasks.

**Outcome:**
The List View supports searching, combined filtering, sorting and
grouping, with efficient rendering improvements.

**Lesson learned:**
Search, filtering, sorting and grouping should be designed to work
together. Separating these responsibilities makes the implementation
easier to understand, test and maintain.

### 4.3 Saved Views
**AI Tool:** ChatGPT

**Important questions:**
-   How can a saved view preserve its selected filters, sorting,
    grouping and layout preferences?
-   How should users edit, rename and delete saved views?
-   How can I verify that saved view changes remain after refreshing the
    application?

**Problems encountered:**
Saved views needed to preserve multiple settings rather than only
storing a view name. Their editing and deletion operations also needed
to remain consistent with the saved data.

**Solutions attempted:**
-   Reviewed how saved view preferences should be represented and
    stored.
-   Implemented saving, editing, renaming and deleting operations.
-   Tested whether the selected preferences were restored correctly.
-   Refreshed the application to verify that deleted saved views
    remained deleted.

**Outcome:**
Saved views support saving filters, sorting, grouping and layout
preferences, as well as editing, renaming and deleting saved views.

**Lesson learned:**
A saved view represents a collection of user preferences, not just a
name. Its stored settings must be restored and updated consistently.

### 4.4 Kanban Board: Drag-and-Drop Integration
**AI Tool:** ChatGPT

**Important questions:**
-   How should drag-and-drop functionality be integrated into the
    existing Kanban Board?
-   How can a task's status be updated when it is dropped into another
    column?
-   How can the existing task update operation be reused instead of
    duplicating database logic?

**Problems encountered:**
-   TypeScript errors occurred while adapting the drag-and-drop
    implementation to the selected dnd-kit API.
-   The earlier implementation approach needed to be replaced when
    migrating from `@dnd-kit/core` to `@dnd-kit/react`.
-   The dragged card initially appeared to move backwards before
    settling in its destination column.

**Solutions attempted:**
-   Reviewed the newer dnd-kit API and its documentation.
-   Replaced the earlier drag-and-drop setup with `DragDropProvider`,
    `useDraggable` and `useDroppable`.
-   Connected draggable task cards to status-based drop targets.
-   Reused the existing `editTask()` operation to update task statuses.
-   Tested moving tasks between columns and checked that the updated
    status was saved.

**Outcome:**
Tasks can be moved between Kanban columns and valid status changes are
reflected in the application and persisted in Supabase.

**Lesson learned:**
A drag-and-drop interaction must update the underlying application data,
not just change the card's visual position. Understanding the library
API and reusing existing business logic helps maintain consistency.

### 4.5 Kanban Board: Dependencies and Failed Updates
**AI Tool:** ChatGPT

**Important questions:**
-   How should the Kanban Board prevent a task from being moved to Done
    when its dependencies are unresolved?
-   What should happen if a database update fails after a drag-and-drop
    operation?
-   How can the application avoid displaying a status change that was
    not successfully saved?

**Problems encountered:**
A task should not be marked Done when its required dependencies are
unresolved. Database failures also needed to be handled without leaving
the application in an incorrect state.

**Solutions attempted:**
-   Reused the existing task update logic and dependency validation.
-   Tested moving a task with an unfinished prerequisite into the Done
    column.
-   Simulated a failed database update by testing while offline.
-   Checked that the original status remained unchanged when the update
    failed.
-   Checked that an appropriate error notification was displayed.

**Outcome:**
Unresolved dependencies prevent the tested invalid status update. Failed
database updates do not leave the task displaying an unsaved status
change.

**Lesson learned:**
Business rules must be enforced during user interactions, not just in
forms. Error handling is also important because a user interface should
accurately reflect the result of a database operation.

### 4.6 Kanban Board: Keyboard Accessibility
**AI Tool:** ChatGPT

**Important questions:**
-   How can keyboard users open a task card without accidentally
    starting a drag operation?
-   How can the drag-and-drop interaction remain accessible through the
    keyboard?

**Problem encountered:**
The keyboard Enter and Space interactions for opening a task conflicted
with the drag-and-drop keyboard controls.

**Solutions attempted:**
-   Reviewed the interaction between the task card and the drag-and-drop
    controls.
-   Separated the task card's main button from its dedicated drag
    handle.
-   Tested opening the task dialog using Enter and Space.
-   Tested keyboard dragging using the drag handle, arrow keys and
    confirmation.

**Outcome:**
The task card can be opened using the keyboard, while the separate drag
handle supports keyboard drag-and-drop interaction.

**Lesson learned:**
Keyboard accessibility needs to be considered when designing interactive
components. Separating controls with different purposes can prevent
interaction conflicts.

### 4.7 Calendar View: Implementation and Navigation
**AI Tool:** ChatGPT

**Important questions:**
-   How can FullCalendar be integrated into an existing React and
    TypeScript application?
-   How can tasks from the shared application state be displayed
    according to their due dates?
-   How can Month View, Week View and calendar navigation be
    implemented?
-   How should overdue and upcoming deadlines be identified and
    displayed?

**Problems encountered:**
-   Integrating FullCalendar with the existing application state
    required understanding its event format and controller.
-   Date-only values from the database needed to be converted
    consistently for calendar display.
-   Calendar navigation and toolbar layout needed adjustments to work
    with different screen sizes.
-   Date numbers in Week View were difficult to read on mobile portrait
    screens.

**Solutions attempted:**
-   Reviewed FullCalendar's React integration and relevant APIs.
-   Connected calendar events to the existing shared task state.
-   Used date utility functions to handle database date values.
-   Implemented Month View, Week View, previous and next navigation and
    a Today button.
-   Added CSS adjustments for calendar layout and responsive behaviour.
-   Added a mobile guidance note recommending landscape orientation for
    clearer Week View date numbers.

**Outcome:**
The Calendar View displays tasks according to their due dates and
supports month and week navigation. Overdue and upcoming tasks are
highlighted and the layout was manually tested on desktop, tablet and
mobile devices.

**Lesson learned:**
Integrating a third-party calendar library requires understanding its
event structure, date handling and available configuration options.
Responsive calendar layouts also need to be tested separately because
date cells can become difficult to read on smaller screens.

### 4.8 Calendar View: Task Editing and Date Validation
**AI Tool:** ChatGPT

**Important questions:**
-   How can users open an existing task from a calendar event?
-   How can the existing TaskDialog be reused instead of creating
    another task editing form?
-   How can invalid start and due date combinations be prevented?
-   How can calendar date changes be synchronized with Supabase and
    other views?

**Problems encountered:**
-   Calendar date changes needed to follow the same validation rules as
    the existing task form.
-   Date-only database values needed consistent formatting to avoid
    incorrect dates.
-   Changes made in Calendar View needed to update the shared
    application state and remain consistent with other views.

**Solutions attempted:**
-   Reused the existing TaskDialog for opening and editing calendar
    tasks.
-   Reviewed the existing date validation and date utility functions.
-   Reused the existing `updateTask()` API operation to persist modified
    due dates.
-   Updated shared task state after successful database operations.
-   Tested invalid date ranges and verified that invalid changes could
    not be submitted.
-   Refreshed the application to verify that saved dates remained
    correct.

**Outcome:**
Users can open tasks from Calendar View and modify their dates. Valid
changes are saved to Supabase and reflected in other relevant views.

**Lesson learned:**
Reusing existing components, API functions and validation logic reduces
duplicated code and helps maintain consistent behaviour across different
parts of an application.

### 4.9 Calendar View: Drag-and-Drop Rescheduling and Error Handling
**AI Tool:** ChatGPT

**Important questions:**
-   How can drag-and-drop rescheduling be implemented in both Month View
    and Week View?
-   How can a task's new due date be saved after it is dropped onto
    another calendar date?
-   How can the original date be restored if the database update fails?
-   How can success and error notifications display useful information
    to users?
-   How can failed date updates be handled without changing the
    application's selected theme?

**Problems encountered:**
-   Drag-and-drop interactions needed to update the database rather than
    only moving the task visually.
-   The original task date needed to be restored when a database update
    failed.
-   Success and error notifications needed to communicate the result
    clearly.
-   The implementation needed to avoid affecting unrelated application
    settings, including the selected light or dark theme.

**Solutions attempted:**
-   Installed and configured the FullCalendar interaction plugin.
-   Enabled editable calendar events.
-   Implemented an event-drop handler to process rescheduling.
-   Reused `updateTask()` to save the new due date to Supabase.
-   Updated the shared application state after a successful update.
-   Used FullCalendar's `revert()` function to restore the original
    calendar position when saving failed.
-   Added success notifications showing the task name, original due date
    and new due date.
-   Added error notifications when a rescheduling operation failed.
-   Tested successful and failed drag-and-drop operations in both Month
    View and Week View.
-   Temporarily disconnected the internet to simulate failed database
    updates.
-   Verified that the original date was restored and remained unchanged
    after refreshing.

**Outcome:**
Tasks can be rescheduled by dragging them to another date in Month View
and Week View. Successful changes are persisted and synchronized, while
failed updates restore the original calendar position and display an
error notification.

**Lesson learned:**
Drag-and-drop functionality must account for both successful and failed
database operations. Restoring the original interface state after a
failed update prevents users from seeing changes that were never saved.
It is also important to keep unrelated application settings separate
from individual feature operations.

### 4.10 Calendar View: Testing and Responsive Behaviour
**AI Tool:** ChatGPT

**Important questions:**
-   How should empty, loading and error states be tested?
-   How can overdue and upcoming deadline boundaries be verified?
-   How should calendar responsiveness be checked across desktop, tablet
    and mobile screens?
-   How can light and dark themes be verified without affecting calendar
    functionality?

**Problems encountered:**
-   Calendar behaviour needed to be verified under different loading and
    network conditions.
-   Deadline indicators required testing around date boundaries.
-   Calendar Week View date numbers were less readable in mobile
    portrait orientation.
-   Theme and responsive behaviour needed separate verification.

**Solutions attempted:**
-   Tested the empty state with no active tasks having due dates.
-   Tested the loading state while tasks were being fetched.
-   Temporarily disconnected the internet to test the calendar error
    state.
-   Tested overdue and upcoming deadline indicators, including date
    boundaries.
-   Tested invalid date ranges and failed date updates.
-   Checked light and dark themes.
-   Tested Month View and Week View on desktop, tablet and mobile
    devices.
-   Checked mobile portrait and landscape orientations.
-   Added guidance recommending landscape orientation for clearer Week
    View date numbers.

**Outcome:**
The Calendar View's empty, loading and error states were manually
verified. Deadline indicators, date validation, failed updates, themes
and responsive layouts were also tested.

**Lesson learned:**
Testing should cover more than the normal successful workflow. Network
failures, empty data, invalid dates, different screen sizes and theme
changes can reveal problems that may not appear during ordinary use.

### 4.11 Code Quality and Automated Testing
**AI Tool:** ChatGPT

**Important questions:**
-   How can the project be checked for TypeScript errors and formatting
    problems?
-   How should a testing environment be configured for React components?
-   How can component interactions be tested without relying entirely on
    manual browser testing?

**Problems encountered:**
The project needed a consistent testing setup to support verification of
individual components and their interactions.

**Solutions attempted:**
-   Configured Vitest and jsdom.
-   Installed React Testing Library, jest-dom and user-event.
-   Created a basic test to verify the testing environment.
-   Added Toast component tests covering notification rendering,
    accessibility role, close action, conditional action buttons and
    undo action.
-   Ran TypeScript checks, production builds and formatting checks.

**Outcome:**
The initial automated testing setup was verified, with six initial tests
passing. Additional automated tests can be added as development
continues.

**Lesson learned:**
Testing should be performed throughout development rather than postponed
until the end. TypeScript checks, production builds, formatting checks,
automated tests and manual interaction tests each help identify
different types of problems.

### 4.12 Dashboard: Statistics, Deadlines and Project Progress
**AI Tool:** ChatGPT

**Important questions:**
-   Which task statistics should be displayed to make the Dashboard
    useful without repeating information unnecessarily?
-   Should overdue and upcoming task counts be shown alongside their
    task lists?
-   How can completion statistics and project progress be calculated
    from the existing shared task and project data?
-   How can archived or deleted tasks be excluded from the relevant
    Dashboard summaries?
-   How can the Dashboard remain consistent with the project's existing
    project-filtering behaviour?

**Problems encountered:**
-   The Dashboard needed to present useful task totals and completion
    information without making the statistics repetitive.
-   Statistics, overdue and upcoming tasks and project progress needed
    to reflect the underlying application data.
-   The Dashboard needed to handle empty data and loading or error
    conditions appropriately.

**Solutions attempted:**
-   Reviewed the assignment's Dashboard requirements and the existing
    shared application state.
-   Planned and implemented task statistics and completion progress
    indicators.
-   Added overdue and upcoming task summaries.
-   Added project progress indicators.
-   Connected the Dashboard calculations and displayed information to
    the existing application data.
-   Reviewed the presentation of counts and percentages to avoid
    unnecessary repetition.

**Outcome:**
The Dashboard displays task and completion statistics, overdue and
upcoming task information and project progress indicators using the
application's underlying data.

**Lesson learned:**
Dashboard statistics should communicate useful information without
duplicating the same meaning in multiple places. Their calculations must
also follow the application's task data and filtering rules.

### 4.13 Dashboard: Status and Priority Charts, Styling and Responsive Layout
**AI Tool:** ChatGPT

**Important questions:**
-   How can task distribution by status and priority be visualised using
    the actual task data?
-   How can users switch between bar and donut chart presentations?
-   How can the charts display meaningful labels, totals and consistent
    status and priority colours?
-   How can the donut charts remain readable and consistent at desktop,
    tablet and mobile widths?
-   How should the chart cards and controls adapt to narrower tablet
    layouts?

**Problems encountered:**
-   The status and priority charts needed to display accurate counts and
    use consistent colours for their respective categories.
-   Bar charts needed to show the values clearly, while donut charts
    needed to display the active-task total in the centre.
-   Donut chart sizing and layout needed adjustment for narrower
    screens, including the iPad Pro portrait viewport.
-   White outline lines appeared around donut chart segments and needed
    to be removed.

**Solutions attempted:**
-   Used Recharts to implement status and priority distribution charts.
-   Added controls to switch between bar and donut chart presentations.
-   Applied the corresponding status and priority colours to chart
    segments and bars.
-   Added values to the bar charts and displayed the active-task total
    in the centre of the donut charts.
-   Adjusted the donut chart radii and responsive chart layout.
-   Removed the unwanted donut segment outlines.
-   Adjusted the chart-card layout so the charts stack at narrower
    viewport widths.
-   Reviewed the chart controls, legends and card spacing at desktop,
    tablet and mobile sizes.

**Outcome:**
The Dashboard includes status and priority distribution charts with bar
and donut presentations, category colours, displayed values and a
central active-task total. The chart layout was adjusted and manually
checked across desktop, tablet and mobile viewport sizes.

**Lesson learned:**
Data visualisations need to be checked for both data accuracy and
readability. Responsive chart layouts require attention to the available
content width, not only the overall viewport width.

### 4.14 Dashboard: Shared-State Integration and Verification
**AI Tool:** ChatGPT

**Important questions:**
-   How can Dashboard updates be verified against changes made in other
    application views?
-   Which integration checks are needed to confirm that the Dashboard
    uses the shared application state?
-   How should light and dark themes and responsive layouts be checked?
-   Which commands should be run to verify TypeScript compilation,
    linting and the production build?

**Problems encountered:**
-   The Dashboard needed to remain consistent with task updates made in
    other views.
-   The responsive chart layout needed another check at the iPad Pro
    portrait viewport after CSS adjustments.
-   The production build reported a large JavaScript bundle warning even
    though the build completed successfully.

**Solutions attempted:**
-   Used the shared application state for Dashboard information.
-   Created a temporary task in List View and checked that the relevant
    changes appeared in Board, Calendar, Timeline and Dashboard.
-   Checked the Dashboard in light and dark themes.
-   Tested responsive layouts on desktop, mobile and iPad Pro portrait
    (1032 × 1376) after the chart CSS adjustments.
-   Ran `npx tsc -b` and `npm run lint`.
-   Ran `npm run build` and reviewed the build output.
-   Tested the Dashboard with realistic data, including multiple
    projects, different task statuses and priorities, completed tasks,
    overdue tasks and upcoming tasks.

**Outcome:**
The shared-state, cross-view, theme, responsive-layout and
realistic-data checks were completed. TypeScript compilation and linting
passed with no errors. The production build completed successfully. Vite
displayed a warning that the minified JavaScript bundle exceeded 500 kB;
this was a warning rather than a build failure.

**Lesson learned:**
Integration testing should verify that information remains consistent
across views, not just that one page works on its own. A successful
production build can also report performance warnings that should be
understood and considered separately from build errors.

### 4.15 Keyboard Command Palette
**AI Tool:** ChatGPT

**Important questions:**
- How can a global keyboard command palette be implemented in the existing React and TypeScript application?
- How can `Ctrl + K` open the palette and `Escape` close it?
- How can navigation and task operation commands be searched and displayed?
- How can users move between command results using `Arrow Up` and `Arrow Down`, then execute the selected command using `Enter`?
- How can existing task operations be reused for editing, duplicating, archiving, restoring and deleting tasks?
- How should unavailable actions and failed operations be handled without breaking the Command Palette?
- How can React Hook and TypeScript errors be resolved while keeping the implementation consistent with the existing coding style?

**Problems encountered:**
- The Command Palette needed to support both navigation commands and task operations without duplicating existing application functionality.
- ESLint reported `react-hooks/set-state-in-effect` errors because two effects synchronously updated the selected command and task indexes.
- TypeScript reported an error because the `delete-task` case was unreachable in a switch statement after the delete operation had already been handled earlier in the function.
- The main command palette needed to provide appropriate feedback when an action was unavailable or an operation failed.

**Solutions attempted:**
- Reviewed the existing application structure, task operations and state management before implementing the Command Palette.
- Created `CommandPalette.tsx` and integrated the global overlay into `App.tsx`.
- Implemented `Ctrl + K` to open the palette and `Escape` to close it.
- Defined searchable navigation commands for Dashboard, List, Board, Calendar, Timeline, Projects and Team.
- Added task operation commands for Create, Edit, Duplicate, Archive, Restore Archived and Delete.
- Implemented command filtering and an empty-results message when no commands match the search query.
- Used `Arrow Up`, `Arrow Down` and `Enter` to support keyboard-based command selection and execution.
- Connected task operations to the existing application state and task management functions.
- Used derived selected indexes to keep the displayed selection within the available command and task results instead of synchronously updating selection state through effects.
- Removed the unreachable `delete-task` switch case because the delete operation was already handled before the switch statement.
- Reviewed the error handling and feedback for unavailable actions and failed operations.
- Tested opening and closing the palette, searching, empty results, keyboard navigation, navigation commands and all supported task operations.
- Tested the Restore Archived action when no archived tasks were available.
- Tested a failed task operation while offline and verified that appropriate error feedback appeared without breaking the Command Palette.

**Outcome:**
The Keyboard Command Palette was successfully implemented and integrated into the application. Users can search for navigation and task operation commands, select and execute them using the keyboard and receive appropriate feedback when actions are unavailable or operations fail.

All planned Command Palette testing items passed. ESLint completed without errors, formatting checks passed and the production build completed successfully. Vite reported a JavaScript bundle-size warning because the main minified bundle exceeded 500 kB; this did not prevent the production build from succeeding.

**Lessons learned:**
- Global keyboard shortcuts should be implemented carefully to avoid interfering with existing dialogs and application interactions.
- Searchable commands and keyboard selection need to remain synchronized when the available results change.
- Derived values can help keep displayed selections valid without introducing unnecessary state updates and effects.
- Existing task management functions should be reused instead of duplicating business logic in the Command Palette.
- TypeScript errors can reveal unreachable code or incorrect assumptions about how a function handles different actions.
- Unavailable actions and failed operations should provide clear feedback rather than leaving users uncertain about whether an operation succeeded.
- Keyboard accessibility requires more than adding shortcuts. Users should also be able to search, select and execute commands without depending entirely on mouse navigation.
- Running ESLint, formatting checks and a production build helps verify code quality and identify issues before considering an implementation complete.

### 4.16 Import and Export: Data Validation and Database Import
**AI Tool:** ChatGPT

**Important questions:**
- How should project data and related records be structured for JSON and CSV export?
- Which fields and relationships should be validated before importing data?
- How can invalid or duplicate records be detected before database changes are made?
- How can JSON and CSV imports preserve relationships between projects, sections, tasks, tags, assignees and dependencies?
- How can a database import be performed atomically so that a failed operation does not leave partially imported records?
- How should imported data be reflected in the application's shared state after a successful import?
- How should import success, validation errors and database failures be communicated to users?

**Problems encountered:**
- JSON and CSV imports required different validation and data-mapping approaches.
- CSV records needed to reference existing projects, sections and tags because the CSV import process imports tasks into existing project data.
- Related records such as task tags and dependencies needed to be mapped correctly during import.
- Duplicate records and invalid relationship references needed to be rejected before database changes were made.
- Database imports needed to avoid partial changes when an insertion failed.
- The CSV validation process initially rejected a sample because its Priority value was not supported by the defined values.
- Successful imports needed to refresh the shared application state so that newly imported records appeared in the application.

**Solutions attempted:**
- Reviewed the existing database structure and relevant TypeScript types before implementing the import and export operations.
- Implemented JSON and CSV export functions for the supported project and task data.
- Added JSON validation for the file structure, required fields and supported values.
- Added CSV validation for headers, row values, required fields and supported values.
- Implemented relationship validation and duplicate detection for imported records.
- Added validation for project, section, assignee, tag and dependency references.
- Implemented PostgreSQL database functions for JSON and CSV imports.
- Used an atomic database operation for JSON imports to ensure that failed imports were rolled back.
- Implemented the CSV import operation to insert tasks and their related tag assignments and dependencies into existing project data.
- Reviewed the CSV sample data and corrected the unsupported Priority value so that it matched the accepted values.
- Tested successful JSON and CSV imports using sample data.
- Tested invalid files and duplicate imports to verify that they were rejected without inserting unintended records.
- Triggered a database constraint failure during JSON import and checked that the transaction rollback prevented partial insertion.
- Updated the Import/Export page to display success and error messages, loading states and imported record counts.
- Connected successful imports to the shared application state refresh function.
- Tested both export buttons and checked that the downloaded JSON and CSV files could be opened.

**Outcome:**
The Import and Export feature was successfully implemented and verified. JSON and CSV files can be exported, while imported files are validated for their structure, supported values, relationships and duplicate records. Successful imports save the supported records and refresh the application state. Invalid imports and failed database operations are rejected without leaving partially imported records.

**Lessons learned:**
- Importing data requires more than checking whether a file can be parsed. Its structure, field values and relationships must also be validated.
- Different file formats may require different validation and data-mapping approaches.
- Related records must be inserted in an appropriate order so that database relationships remain valid.
- Database transactions help protect data integrity by rolling back changes when an import operation fails.
- Duplicate detection is important when importing data that may already exist in the database.
- Client-side validation and database-level constraints serve different purposes and should work together.
- Successful database operations should be followed by a shared-state refresh so that the interface reflects the latest saved data.
- Import feedback should explain whether an operation succeeded or failed and provide useful information about the records involved.
- Testing both successful and failed imports is necessary to verify data integrity rather than only checking whether records can be inserted.

### 4.17 Notifications: In-App Notification System and Deadline Processing
**AI Tool:** ChatGPT

**Important questions:**
- How can in-app notifications be implemented for task assignments, reassignment, status changes and due-date changes?
- How should notification triggers be defined so that relevant task events automatically generate notifications?
- How can the system identify the intended recipient and the user who performed the action?
- How can users be prevented from receiving notifications about their own actions?
- How can unnecessary duplicate notifications be prevented?
- How can deadline reminders and overdue notifications be generated automatically?
- How can notification ownership and access be protected using Supabase Row Level Security (RLS)?
- How should users view, mark as read, dismiss and clear their notifications?
- How can unread notification counts remain accurate after notification management actions?
- How can loading, empty and error states be handled in the notification interface?
- How can notification components be tested using Vitest and React Testing Library?

**Problems encountered:**
- The notification system needed to identify the correct recipient for different task events.
- Notifications needed to distinguish between the user performing an action and the user receiving the notification.
- Duplicate notifications needed to be prevented without unnecessarily modifying the existing database structure.
- The original notification creation approach needed to be secured so that users could not arbitrarily create notifications for other users.
- Deadline reminders and overdue notifications required automated processing rather than relying on users opening the application.
- Dismissing an unread notification needed to update the unread count correctly.
- The notification interface needed to remain synchronized with the notification data after individual and bulk management actions.
- The project environment did not have Docker or Podman installed, preventing local Supabase Edge Function execution.
- The notification system needed appropriate access restrictions to prevent users from viewing or modifying another user's notifications.

**Solutions attempted:**
- Reviewed the existing Supabase database structure, task API operations and application state before implementing the notification system.
- Created notification types and database support for storing user-specific notifications.
- Implemented notification API functions for retrieving, updating, marking as read and dismissing notifications.
- Created a notification state hook to manage notification data and unread counts.
- Integrated the notification bell and notification panel into the application's TopBar.
- Implemented database triggers for relevant task events, including assignments, reassignment, status changes and due-date changes.
- Used database request context to identify the authenticated user performing an action and implemented checks to avoid notifying users about their own actions.
- Disabled the previous Edge Function notification creation endpoint and used database-controlled notification creation instead.
- Implemented duplicate prevention using a 30-second duplicate-check window for relevant task event notifications.
- Created a PostgreSQL function named `process_task_deadline_notifications()` to generate upcoming deadline reminders and overdue notifications.
- Configured the function to process 7-day, 3-day and 1-day deadline reminders, as well as overdue tasks.
- Added duplicate prevention to deadline processing and excluded completed, unassigned, archived and deleted tasks.
- Used an advisory transaction lock to prevent overlapping deadline-processing executions.
- Configured a Supabase Cron job to execute deadline processing every 15 minutes.
- Implemented individual and bulk notification management, including marking notifications as read, dismissing individual notifications and clearing all notifications.
- Reviewed and corrected the unread count behaviour when individual notifications were dismissed.
- Implemented notification filtering, dropdown dismissal, empty states, loading states, error feedback and light and dark theme styling.
- Reviewed the Supabase RLS policies to verify that authenticated users could only view and update notifications belonging to their own user accounts.
- Created component tests for `NotificationPanel.tsx` using Vitest and React Testing Library.
- Added 10 automated tests covering notification rendering, unread filtering, empty and loading states, error feedback and notification management callbacks.
- Tested notification generation, persistence, unread counts, individual and bulk management, deadline reminders, overdue notifications and duplicate prevention.
- Formatted the notification-related files using Prettier.
- Ran the automated tests, ESLint checks and production build to verify the implementation.

**Outcome:**
The Notifications feature was successfully implemented and verified. The application supports in-app notifications for task assignments, reassignment, status changes and due-date changes. Automated deadline processing generates upcoming deadline reminders and overdue notifications, with duplicate prevention to avoid unnecessary notifications.

Users can view and manage their notifications through the notification panel, including marking individual or all notifications as read, dismissing individual notifications and clearing notifications. The unread count updates correctly and the interface supports unread filtering, loading, empty and error states, dropdown dismissal and light and dark themes.

The implementation passed all 10 automated component tests. ESLint completed with no errors or warnings, the notification-related files passed Prettier formatting checks and the production build completed successfully. The production build displayed a JavaScript bundle-size warning, but this did not prevent the build from succeeding.

Supabase RLS policies were inspected and confirmed to restrict notification access and updates to the authenticated user's own notifications. Full cross-account runtime testing was not performed.

**Lessons learned:**
- Notification systems need clearly defined events, recipients and notification types to ensure that relevant users receive the correct information.
- Database triggers can help generate notifications automatically when important task changes occur.
- The authenticated actor and notification recipient should be handled separately to avoid notifying users about their own actions.
- Duplicate prevention is important because repeated events or automated processing can otherwise generate unnecessary notifications.
- Deadline notifications require reliable scheduled processing to ensure that reminders and overdue notifications are generated even when users are not actively using the application.
- Database transaction locks can help prevent overlapping scheduled operations.
- Row Level Security is important for protecting user-specific notification data.
- Notification management operations must update both the stored notification records and the displayed unread count consistently.
- Automated component tests and manual testing serve different purposes and should be used together.
- Testing deadline boundaries, duplicate prevention, persistence and notification management helps verify more than just whether notifications can be displayed.
- Loading, empty and error states are important because the notification interface must handle different application and network conditions.
- Running TypeScript checks, linting, formatting checks and production builds helps identify problems before considering a feature complete.

### 4.18 Audit History: Readable Activity Descriptions and Team Audit Records
**AI Tool:** ChatGPT

**Important questions:**
- How can audit records show meaningful descriptions instead of technical IDs or raw database values?
- How should task assignee changes display user names instead of UUIDs?
- How can team creation, updates, member additions, member removals and deletion be described clearly?
- How can multiple members added or removed in one operation be displayed together in a single audit entry?
- How should the team member count in a creation or deletion record be calculated?
- How can audit descriptions be tested to confirm that the correct information is displayed?

**Problems encountered:**
- Some audit records contained UUIDs or technical change values that were difficult for users to understand.
- Team-related audit records needed to display the team name and useful membership information.
- Bulk member changes needed to be represented as one readable audit entry rather than displaying confusing or incomplete details.
- The member count for team creation needed to exclude the team creator.
- Audit history pagination needed to support direct page-number entry while handling empty, invalid and out-of-range values.

**Solutions attempted:**
- Reviewed the audit description helper and the data stored in each audit record.
- Updated task assignee descriptions to look up and display user names instead of UUIDs.
- Improved team creation and deletion descriptions to show the team name and member count, excluding the creator.
- Updated team modification descriptions to show readable Name and Description changes.
- Updated bulk Members Added and Members Removed descriptions to display the affected member names together in one audit entry.
- Implemented pagination with 10 audit records per page.
- Added Previous and Next controls and a page-number input that allows users to type a page number directly.
- Added page-number validation so empty input is restored, zero is clamped to the first page and values above the available range are clamped to the last page.
- Reset pagination to the first page when the selected filters or search text change.
- Tested the relevant audit descriptions and pagination interactions in the browser.

**Outcome:**
The audit history displays more readable descriptions for task assignee changes and team creation, updates, bulk member additions, bulk member removals and deletion. Pagination was browser-tested, including Previous and Next navigation, direct page-number entry, Enter key handling, empty input, zero, out-of-range values and resetting to the first page after changing filters or search text.

**Lessons learned:**
- Audit records should be understandable to users, not just technically accurate database records.
- Related changes made in one bulk operation should be grouped into a clear activity description where appropriate.
- User IDs should be translated into readable names when the required user information is available.
- Pagination inputs need validation because users can enter empty, invalid or out-of-range values.
- Filters, search and pagination are connected: changing the result set should return the user to a valid page.

### 4.19 Teams Management: Dialog Dismissal Behaviour
**AI Tool:** ChatGPT

**Important questions:**
- How can dialogs be prevented from closing when a user clicks outside the dialog content?
- How can outside-click dismissal be disabled without removing the Escape key or Close/Cancel button behaviour?
- Which parts of the Create/Edit Team, Delete Confirmation and Team Overview dialogs need to be updated?

**Problem encountered:**
The Create/Edit Team, Delete Confirmation and Team Overview dialogs closed when users clicked the backdrop outside the dialog content. The intended behaviour was to keep each dialog open unless the user used an explicit closing action.

**Solutions attempted:**
- Reviewed the `onMouseDown` handlers attached to the three dialog backdrops in `TeamsPage.tsx`.
- Removed the backdrop `onMouseDown` closing handlers while keeping the backdrop elements and dialog content structure.
- Kept the existing Escape key event listener so it could continue closing the dialogs.
- Kept the existing Close and Cancel buttons.
- Tested clicking outside each dialog to verify that it remained open.
- Tested the Escape key and the relevant Close/Cancel buttons to verify that users could still close the dialogs.

**Outcome:**
The Create/Edit Team, Delete Confirmation and Team Overview dialogs no longer close when users click outside their content. The Escape key and the existing Close/Cancel buttons continue to close the dialogs correctly. All three dialog behaviours were tested successfully in the browser.

**Lessons learned:**
- Dialog dismissal behaviour should be intentional and consistent across the application.
- Removing outside-click dismissal does not require removing other closing methods such as Escape or explicit buttons.
- When several dialogs share the same backdrop behaviour, each dialog should be checked so that the change is applied consistently.
- Browser testing is important to confirm that disabling one interaction does not accidentally break the remaining ways to close a dialog.

### 4.20 Performance Optimization: Application Performance Improvements
**AI Tool:** ChatGPT

**Important questions:**
- How can obvious performance bottlenecks be identified across the application's different views?
- How can filtering, sorting, grouping and task rendering be optimized to support larger task collections?
- How can repeated Dashboard calculations and unnecessary chart updates be reduced?
- How can Maps improve task and dependency lookups in Timeline View?
- How can unnecessary Supabase data retrieval and dependency refetching be avoided?
- How can React contexts and component rendering be optimized to reduce unnecessary updates?
- How can Calendar event processing and configuration be made more efficient?
- Which optimization opportunities actually justify code changes and which should remain unchanged?

**Problems encountered:**
- Some application operations involved repeated calculations or searches through task and dependency collections.
- Dashboard statistics and chart data needed to avoid unnecessary recalculation and rendering.
- Dependency operations could retrieve more data than necessary.
- Shared application contexts could cause unrelated components to update when context values changed.
- Some components required review to determine whether additional memoization would provide meaningful benefits.
- Database indexes needed to be evaluated against actual query patterns and execution results rather than added without justification.

**Solutions attempted:**
- Reviewed List View filtering, sorting, grouping and task rendering to identify potential performance bottlenecks.
- Optimized List View data processing and rendering to support larger task lists efficiently.
- Consolidated Dashboard statistics into a memoized calculation to avoid unnecessary repeated processing.
- Optimized Dashboard deadline calculations by reusing calculated date values.
- Memoized Dashboard chart data and optimized chart component rendering using `React.memo`.
- Optimized Timeline View task lookups by using Maps to avoid repeated searches through task collections.
- Reused precomputed task conflict information during Timeline View processing.
- Optimized timeline conflict checking by indexing tasks and dependencies for more efficient lookups.
- Optimized workload calculations by parsing task timestamps once per task.
- Reviewed task dependency validation and optimized dependency traversal and task resolution using Maps.
- Reviewed Supabase query efficiency and pagination to reduce unnecessary data retrieval.
- Optimized task dependency operations to reuse existing dependency records instead of repeatedly retrieving all dependency records from Supabase.
- Updated TaskDialog and TimelineView to share dependency state and avoid unnecessary dependency refetching.
- Reviewed existing database indexes and query execution performance to determine whether additional indexes were necessary.
- Evaluated the proposed database indexes and determined that additional indexes were not justified by the current query patterns and execution results.
- Refactored application state into focused contexts for tasks, projects, dependencies, people, profiles and application status.
- Memoized context values to reduce unnecessary component updates caused by context changes.
- Migrated application components to use the relevant focused context hooks.
- Optimized Kanban task rendering using `React.memo` to reduce unnecessary TaskCard re-renders.
- Simplified TaskCard props to use stable primitive values where appropriate, improving memoization effectiveness.
- Reviewed KanbanColumn, ChecklistEditor and TaskDialog for unnecessary calculations and rendering work, applying optimizations where justified.
- Optimized TaskDialog checklist processing by calculating checklist groups and progress in a single memoized pass.
- Optimized TaskDialog task and dependency lookups by reusing memoized Maps and filtered collections.
- Reviewed Calendar View event processing and date calculations to avoid unnecessary repeated work.
- Reused the existing task reference in the Calendar View error handler instead of performing another task lookup.
- Moved the FullCalendar plugin configuration outside the component to keep the configuration stable between renders.
- Reviewed CalendarTaskEvents and CalendarPage and determined that additional memoization was unnecessary because they do not perform significant processing.
- Reviewed the Calendar View event rendering callback and determined that additional callback memoization was not necessary for the current implementation.
- Verified the optimized application through relevant feature checks, including Dashboard calculations, Timeline dependency handling, Kanban task interactions, TaskDialog checklist and dependency operations and Calendar event interactions.
- Ran the production build to verify TypeScript compilation and application build compatibility after the optimizations.

**Outcome:**
Successfully completed the performance optimization review and implemented justified improvements across List View, Dashboard, Timeline View, Supabase operations, React rendering and Calendar View. Reduced unnecessary calculations, repeated data lookups, dependency retrievals and component updates through memoization, efficient data structures and focused application contexts. Reviewed database indexing and component-level optimization opportunities, applying changes only where they were justified by the existing implementation and query patterns. Relevant feature interactions were verified and the production build completed successfully.

**Lessons learned:**
- Performance optimization should begin by identifying actual bottlenecks rather than applying optimization techniques everywhere.
- Memoization can reduce repeated calculations, but it should be used where the calculations or rendering work justify it.
- Maps can improve lookup efficiency when repeatedly accessing tasks and dependencies by their IDs.
- Reusing existing data can prevent unnecessary database requests and repeated processing.
- Splitting shared application contexts can reduce unrelated component updates.
- Stable component props can improve the effectiveness of `React.memo`.
- Database indexes should be evaluated using actual query patterns and execution results instead of being added unnecessarily.
- Not every component or callback requires memoization. Keeping lightweight components simple avoids unnecessary complexity.
- Performance improvements must preserve existing application behaviour and data consistency.
- Production builds and relevant feature checks help verify that optimization changes have not introduced implementation errors.

## 5. Verification and Testing
AI assistance was not treated as a replacement for independent testing.

The implementation was reviewed and verified through the following
activities:
- Reviewing suggested code and understanding its purpose before integration.
- Running TypeScript checks using `npx tsc -b`.
- Running the production build using `npm run build`.
- Running formatting checks using `npm run format:check`.
- Running the initial automated tests using the configured Vitest environment.
- Testing task creation, editing and related task operations.
- Testing List View searching, filtering, sorting and grouping.
- Testing saved view operations, including saving, editing, renaming and deleting.
- Testing Kanban drag-and-drop interactions between status columns.
- Testing dependency validation and failed database updates.
- Testing Calendar View Month View and Week View navigation.
- Testing calendar task selection and date editing through the existing TaskDialog.
- Testing calendar drag-and-drop rescheduling in Month View and Week View.
- Testing successful and failed calendar date updates, including restoration of the original date.
- Testing calendar overdue and upcoming deadline indicators and date boundaries.
- Testing Calendar View empty, loading and error states.
- Checking that changes were reflected in other relevant views.
- Testing Dashboard task statistics, completion progress, overdue and upcoming summaries and project progress against realistic task data.
- Testing Dashboard status and priority distribution charts, including bar and donut presentations, category colours, displayed values and central totals.
- Checking Dashboard loading, error and empty states, light and dark themes and responsive layouts on desktop, tablet and mobile.
- Running `npm run lint` and verifying that the production build completed successfully, while noting the bundle-size warning.
- Refreshing the application to verify database persistence.
- Testing keyboard interactions and responsive layouts.
- Checking light and dark themes across relevant application views.
- Testing the Command Palette opening shortcut (`Ctrl + K`) and closing shortcut (`Escape`).
- Testing command searching and empty search results.
- Testing keyboard-based command selection and execution using `Arrow Up`, `Arrow Down` and `Enter`.
- Testing all navigation commands and supported task operations.
- Testing unavailable actions, including attempting to restore archived tasks when no archived tasks were available.
- Testing failed task operations while offline and verifying that appropriate error feedback was displayed.
- Verifying that the Command Palette remained functional after unavailable actions and failed operations.
- Running `npm run lint`, formatting checks and `npm run build` to verify the implementation.
- Testing JSON and CSV exports and checking that the downloaded files could be opened.
- Testing successful JSON and CSV imports using sample data.
- Testing invalid JSON and CSV files and unsupported field values.
- Testing invalid relationships and duplicate records.
- Testing database transaction rollback after an import failure.
- Verifying that failed imports did not leave partially inserted records.
- Verifying that successful imports displayed the correct feedback and refreshed the shared application state.
- Testing task assignment and reassignment notifications to verify that they reached the intended users.
- Testing task status and due-date changes to verify that relevant notifications were generated.
- Testing duplicate prevention for repeated task events.
- Testing notification persistence after refreshing the application.
- Testing 7-day, 3-day and 1-day deadline reminders.
- Testing overdue notification generation and duplicate prevention.
- Testing that completed, unassigned, archived and deleted tasks were excluded from deadline notifications.
- Verifying that the Supabase Cron job executed deadline processing successfully.
- Testing individual and bulk mark-as-read operations.
- Testing notification dismissal and clearing operations.
- Verifying that the unread count updated correctly after notification management actions.
- Testing the unread notification filter.
- Testing notification dropdown dismissal when clicking outside the panel.
- Testing Audit History descriptions for team creation, team updates, bulk member additions, bulk member removals and team deletion.
- Verifying that task assignee changes display user names instead of UUIDs.
- Testing Audit History pagination using Previous and Next, direct page-number entry, Enter, empty input, zero and out-of-range values.
- Verifying that changing Audit History filters or search text resets pagination to the first page.
- Testing Create/Edit Team, Delete Confirmation and Team Overview dialogs to confirm that clicking outside does not close them.
- Testing the Escape key and relevant Close/Cancel buttons to confirm that the three Teams dialogs can still be closed.
- Testing notification empty, loading and error states.
- Testing notification display in light and dark themes.
- Reviewing Supabase RLS policies to verify user-specific notification access restrictions.
- Creating and running 10 automated NotificationPanel component tests using Vitest and React Testing Library.
- Running Prettier checks on the eight notification-related files.
- Running `npm run lint` and verifying that ESLint completed without errors or warnings.
- Running `npm run build` and verifying that the production build completed successfully.
- Reviewing List View filtering, sorting, grouping and rendering performance.
- Verifying Dashboard statistics, deadline calculations and chart data after memoization.
- Checking Timeline View task lookups, conflict checking, dependency handling and workload calculations.
- Reviewing Supabase query efficiency, pagination and dependency retrieval operations.
- Reviewing existing database indexes and using query execution results to evaluate whether additional indexes were necessary.
- Verifying focused application contexts and their integration with existing components.
- Testing Kanban task interactions and TaskCard rendering after applying memoization.
- Testing TaskDialog checklist updates and dependency operations after optimizing data processing.
- Verifying Calendar event display, navigation and drag-and-drop rescheduling after the performance changes.
- Running `npm run build` to verify TypeScript compilation and production build compatibility.

Testing results were reviewed before functionality was considered complete. Manual tests and automated tests were treated as separate verification activities.

## 6. Responsible Use of AI
The developer remained responsible for the implementation and
verification of the project.

AI tools were used as learning and development assistants rather than
replacements for independent problem-solving.

The following practices were followed:
-   Review the requirement and understand the expected behaviour before
    implementation.
-   Ask targeted questions and provide relevant code or error messages
    when seeking assistance.
-   Review AI suggestions instead of accepting them without evaluation.
-   Try suggested solutions and check whether they address the actual
    problem.
-   Investigate alternative approaches and relevant documentation when
    necessary.
-   Adapt code to fit the existing project structure and requirements.
-   Test implemented functionality and relevant edge cases.
-   Record important problems, solutions and lessons learned.

The developer is responsible for understanding, maintaining and
explaining the final implementation, including code that was developed
with AI assistance.

## 7. Lessons Learned
- Breaking larger features into smaller implementation steps makes development easier to manage.
- Understanding existing code before making changes helps prevent unnecessary errors.
- Providing relevant code and error messages helps make AI-assisted troubleshooting more effective.
- AI suggestions should be reviewed and tested instead of being accepted automatically.
- Different approaches may solve the same problem, so it is important to consider how each approach fits the existing application.
- Reusing existing business logic helps maintain consistent behaviour across different views.
- Testing successful operations, invalid operations and failure scenarios helps identify problems that normal usage may not reveal.
- Keyboard accessibility and responsive layouts should be considered during implementation rather than left entirely until the end.
- TypeScript checks, automated tests, production builds and manual testing provide different forms of verification.
- Integrating third-party libraries requires understanding their APIs and how they fit into the existing application.
- Dashboard statistics and charts should be checked against realistic underlying data and remain consistent with the shared application state.
- Responsive data visualisations need to account for the available content width, especially when a desktop-style sidebar reduces the space available on tablet screens.
- Date handling requires consistency between database values, application logic and user interface display.
- AI assistance is most useful when combined with independent thinking, practical testing and a clear understanding of the implemented code.
- A keyboard command palette improves application accessibility by allowing users to find and execute commands without relying entirely on mouse navigation. Its implementation should also account for unavailable actions, failed operations and changing search results.
- Importing external data requires validation of file structure, field values, relationships and duplicate records before database changes are made.
- Database transactions help maintain data integrity by preventing partially completed imports.
- Different import formats may require separate validation and data-mapping logic.
- Successful imports should refresh shared application state, while failed imports should leave existing data unchanged.
- Notification systems should define supported events, recipients and notification types clearly to ensure that relevant users receive appropriate notifications.
- Database triggers can automate notification generation when important application events occur.
- Duplicate prevention helps maintain a useful notification experience without repeatedly informing users about the same event.
- Scheduled database processing can generate deadline reminders and overdue notifications without requiring users to open the application.
- Row Level Security helps protect user-specific information by restricting database access according to the authenticated user.
- Unread notification counts must remain synchronized with individual and bulk notification management operations.
- Automated component tests help verify notification interface behaviour, while manual testing is still necessary for database integration and actual application workflows.
- Testing deadline reminders, overdue notifications, persistence, duplicate prevention and notification management helps verify the complete notification workflow.
- Loading, empty and error states improve the reliability and usability of application interfaces.
- Audit history descriptions should translate technical identifiers and database changes into information that users can understand.
- Bulk membership changes are easier to review when the affected member names are grouped into one audit entry.
- Pagination should validate direct user input and reset when filters or search change the result set.
- Dialogs should have deliberate dismissal behaviour; outside-click, Escape and explicit button actions can be controlled separately.
- Performance optimization should focus on identifiable bottlenecks and measurable improvements rather than applying techniques without a clear reason.
- Efficient data structures, memoization and focused state management can reduce unnecessary processing and rendering.
- Reusing previously retrieved data can reduce unnecessary database requests.
- Database indexing should be based on query requirements and execution evidence.
- Reviewing components that do not need further optimization is also part of making appropriate engineering decisions.
- Optimization should preserve existing functionality while improving the efficiency of the application.