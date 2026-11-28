# ADVANCED TASK MANAGEMENT SYSTEM — BUSINESS RULES

## 1. PURPOSE

This document defines the main business rules and expected system behaviour of the Advanced Task Management System.

The rules are based on the assignment requirements and the features developed in the application. Implementation status is recorded separately to distinguish completed features from features that require further work or verification.

---

## 2. USER AND ACCOUNT MANAGEMENT

### BR-USER-001 — User Authentication

Users must be able to register, log in, and log out securely.

### BR-USER-002 — User Profile

Users must be able to manage their profile information and relevant account settings.

### BR-USER-003 — Profile Picture Management

Users must be able to upload, crop, replace, and remove their profile pictures.

### BR-USER-004 — Profile Picture Fallback

The system must display user initials and assigned avatar colours when a profile picture is unavailable.

### BR-USER-005 — Theme Preferences

Users must be able to switch between light and dark themes, and their selected preference must be preserved.

---

## 3. PROJECT AND SECTION MANAGEMENT

### BR-PROJ-001 — Multiple Projects

Users must be able to create and manage multiple projects.

### BR-PROJ-002 — Project Information

A project can contain a name, description, colour, start date, and end date.

### BR-PROJ-003 — Project Editing

Users must be able to update existing project information.

### BR-PROJ-004 — Project Archiving

Users must be able to archive and restore projects without permanently removing their historical data.

### BR-PROJ-005 — Project Sections

Users must be able to create, edit, and delete sections within a project.

### BR-PROJ-006 — Section Organization

Tasks must be organized under the appropriate project and section.

### BR-PROJ-007 — Section Deletion

Deleting a section must not unintentionally delete the tasks assigned to it.

### BR-PROJ-008 — Project Separation

Tasks and sections must remain associated with their correct projects.

### BR-PROJ-009 — Project Progress

The system should provide an appropriate overview of progress within each project.

### BR-PROJ-010 — Project Switching

Switching between projects should not unnecessarily lose relevant interface state.

---

## 4. TASK MANAGEMENT

### BR-TASK-001 — Task Creation

Users must be able to create tasks.

### BR-TASK-002 — Task Editing

Users must be able to update existing task information.

### BR-TASK-003 — Task Duplication

Users must be able to duplicate an existing task.

### BR-TASK-004 — Task Archiving

Users must be able to archive and restore tasks.

### BR-TASK-005 — Task Deletion

Users must be able to delete tasks. Destructive operations should include an appropriate confirmation or undo mechanism.

### BR-TASK-006 — Task Information

A task can contain:

- Title
- Description
- Priority
- Status
- Start date
- Due date
- Project
- Section
- Assignee
- Tags

### BR-TASK-007 — Task Status

The system must support:

- Backlog
- To Do
- In Progress
- In Review
- Done

### BR-TASK-008 — Task Priority

The system must support:

- Low
- Medium
- High
- Urgent

### BR-TASK-009 — Task Assignment

Tasks must be assignable to appropriate users or team members.

### BR-TASK-010 — Subtasks

The system must support subtasks associated with parent tasks.

### BR-TASK-011 — Nested Checklists

The system should support nested checklist items where implemented.

### BR-TASK-012 — Task Completion

The system must provide suitable indicators of task completion and progress.

### BR-TASK-013 — Comments

Users must be able to add comments to tasks where the feature is implemented.

### BR-TASK-014 — Activity History

Important task changes must be recorded so users can review relevant activity.

### BR-TASK-015 — Recurring Tasks

The system should support recurring task schedules, including daily, weekly, and monthly intervals.

### BR-TASK-016 — Overdue Tasks

The system must identify tasks whose due dates have passed and which remain incomplete.

### BR-TASK-017 — Approaching Deadlines

The system should identify tasks approaching their due dates.

### BR-TASK-018 — Bulk Operations

Users should be able to select multiple tasks and perform supported operations on them.

### BR-TASK-019 — Task Validation

The system must prevent invalid task information, including a due date earlier than its start date.

---

## 5. TASK DEPENDENCIES AND SCHEDULING

### BR-DEP-001 — Task Dependencies

A task must be able to depend on another task.

### BR-DEP-002 — Dependency Completion

The system must handle attempts to complete or move a task when its dependencies remain unresolved, according to the applicable dependency rules.

### BR-DEP-003 — Dependency Visibility

Dependency relationships must be clearly displayed to users.

### BR-DEP-004 — Circular Dependency Prevention

The system must detect and prevent circular dependencies.

### BR-DEP-005 — Invalid Dependency Chains

The system must prevent invalid dependency relationships.

### BR-DEP-006 — Schedule Conflicts

The system should identify scheduling conflicts between dependent tasks.

### BR-DEP-007 — Task Rescheduling

Users should be able to reschedule tasks.

### BR-DEP-008 — Related Date Updates

Relevant task dates should be updated appropriately when scheduling changes occur.

### BR-DEP-009 — Dependency Deletion

The system must handle the deletion of a task that other tasks depend on without leaving invalid dependency records.

### BR-DEP-010 — Date Consistency

Date and time calculations must be handled consistently throughout the application.

---

## 6. TASK VIEWS

### BR-VIEW-001 — List View

Users must be able to view and manage tasks in a list format.

The List View should support:

- Sorting by supported task information.
- Filtering by project, status, priority, assignee, tag, and date.
- Searching by task title and description.
- Grouping by status, priority, project, or assignee.
- Efficient handling of large task lists.

### BR-VIEW-002 — Kanban Board

Tasks must be displayed in status-based columns.

### BR-VIEW-003 — Drag and Drop

Users must be able to move tasks between Kanban columns using drag and drop.

### BR-VIEW-004 — Kanban Synchronization

Changes made in the Kanban Board must be reflected in other relevant views.

### BR-VIEW-005 — Invalid Status Changes

The system must appropriately handle invalid status transitions and unresolved task dependencies.

### BR-VIEW-006 — Calendar View

Users must be able to view tasks according to their due dates.

### BR-VIEW-007 — Calendar Navigation

Users must be able to navigate between calendar months and weeks.

### BR-VIEW-008 — Calendar Deadlines

Overdue tasks and upcoming deadlines must be identifiable in the calendar.

### BR-VIEW-009 — Calendar Task Actions

Users should be able to open tasks and modify relevant dates from the calendar.

### BR-VIEW-010 — Dashboard

The dashboard must provide an overview of task and project information, including:

- Task completion statistics.
- Overdue and upcoming tasks.
- Task distribution by status.
- Task distribution by priority.
- Relevant progress indicators and visual summaries.

### BR-VIEW-011 — Timeline/Gantt View

The Timeline/Gantt view should visualize:

- Task durations.
- Task dependencies.
- Overlapping schedules.
- Scheduling conflicts.

### BR-VIEW-012 — Timeline Navigation

Users should be able to navigate the timeline and perform supported rescheduling actions.

### BR-VIEW-013 — Shared Task Data

All relevant views must use the same underlying task data.

### BR-VIEW-014 — Cross-View Updates

Changes made to a task in one view must be reflected in other relevant views.

---

## 7. SEARCH, FILTERS AND SAVED VIEWS

### BR-FILTER-001 — Global Search

Users must be able to search for relevant tasks across the application.

### BR-FILTER-002 — Task Title / Description Search

Users must be able to search for task title or description in the list page.

### BR-FILTER-003 — Multiple Filters

Users must be able to combine multiple filters.

### BR-FILTER-004 — Advanced Filtering

The system should support more advanced filter conditions, including combined AND/OR conditions where implemented.

### BR-FILTER-005 — Sorting

Users must be able to sort search and filter results.

### BR-FILTER-006 — Grouping

Users must be able to group filtered or searched task results.

### BR-FILTER-007 — Saved Views

Users must be able to save customized views containing their selected filters, sorting, and layout.

### BR-FILTER-008 — Rename Saved Views

Users must be able to rename saved views.

### BR-FILTER-009 — Edit Saved Views

Users must be able to modify saved view settings.

### BR-FILTER-010 — Delete Saved Views

Users must be able to delete saved views.

### BR-FILTER-011 — Preserve View State

Relevant view settings should be preserved when navigating away and returning.

### BR-FILTER-012 — Empty Search Results

The system must handle searches that return no results gracefully.

### BR-FILTER-013 — Invalid Filter Combinations

The system must handle invalid or incompatible filter combinations appropriately.

### BR-FILTER-014 — Saved View Example

A saved view such as "Urgent Tasks This Week" should display urgent tasks due within the current week.

---

## 8. TEAM AND COLLABORATION

### BR-TEAM-001 — Team Management

Users must be able to view and manage available team information.

### BR-TEAM-002 — Team Members

The system must display relevant team member information.

### BR-TEAM-003 — Task Assignment

Users must be able to identify team members assigned to tasks.

### BR-TEAM-004 — User Identification

User avatars, initials, and relevant profile information must be displayed consistently in supported areas.

---

## 9. ADVANCED FEATURES

### 9.1 Keyboard Command Palette

**BR-ADV-CMD-001 — Command Search**

Users must be able to search available application commands through the keyboard command palette.

**BR-ADV-CMD-002 — Command Navigation**

The command palette must support relevant navigation actions.

**BR-ADV-CMD-003 — Command Operations**

Available commands should be able to perform supported task operations.

### 9.2 Import and Export

**BR-ADV-IMPORT-001 — Data Export**

Users must be able to export supported project and task data.

**BR-ADV-IMPORT-002 — Data Import**

Users must be able to import supported JSON or CSV files.

**BR-ADV-IMPORT-003 — Import Validation**

Imported data must be validated before it is added to the application.

**BR-ADV-IMPORT-004 — Invalid Imported Data**

Invalid imported data must be rejected or handled safely without corrupting existing records.

### 9.3 Notifications

**BR-ADV-NOTIF-001 — In-App Notifications**

The system must provide in-app notifications for supported events, including:

- Upcoming deadlines.
- Task assignments.
- Relevant task changes.

**BR-ADV-NOTIF-002 — Notification Feedback**

Notifications must provide clear information about relevant events or actions.

### 9.4 Audit History

**BR-ADV-AUDIT-001 — Record Important Changes**

The system must record important changes made within supported application features.

**BR-ADV-AUDIT-002 — Change Information**

Audit records must provide relevant information about:

- Who made the change.
- What was changed.
- When the change occurred.

**BR-ADV-AUDIT-003 — Audit History Display**

Users must be able to inspect relevant audit history.

**BR-ADV-AUDIT-004 — Consistent Audit Records**

Audit records should accurately reflect the changes made to supported application data.

---

## 10. DATA, PERSISTENCE AND SECURITY

### BR-DATA-001 — Data Persistence

Application data must remain available after users refresh the application or return in a later session.

### BR-DATA-002 — User Data

Relevant user information must be stored securely.

### BR-DATA-003 — Project Data

Project information must be persisted.

### BR-DATA-004 — Task Data

Task information must be persisted.

### BR-DATA-005 — Related Records

Relevant subtasks, comments, tags, dependencies, and settings must be persisted where implemented.

### BR-DATA-006 — Data Relationships

Related records must maintain the correct relationships.

### BR-DATA-007 — User Data Access

Users must only access data permitted by the application's authentication and database security rules.

### BR-DATA-008 — Input Validation

The system must validate user input before processing or saving it.

### BR-DATA-009 — Invalid Requests

Invalid requests must be handled appropriately.

### BR-DATA-010 — API Failure

Database and API failures must be handled without causing unexpected application behaviour.

### BR-DATA-011 — Data Integrity

The system must maintain valid and consistent records when users create, update, archive, restore, or delete data.

### BR-DATA-012 — Database Constraints

Appropriate database constraints and indexes should be used to support data integrity and performance.

### BR-DATA-013 — Environment Configuration

Sensitive configuration values must be managed through environment variables and must not be exposed in the source code.

### BR-DATA-014 — Seed Data

The application must provide realistic sample data so it can be evaluated without manually creating all records.

---

## 11. TECHNICAL AND CODE QUALITY RULES

### BR-TECH-001 — React and TypeScript

The application must use React and TypeScript with strict type checking enabled.

### BR-TECH-002 — Type Safety

The system must use suitable types and interfaces for its main data entities and avoid using `any` as a shortcut.

### BR-TECH-003 — Component Structure

Components should have clear responsibilities and remain reasonably focused.

### BR-TECH-004 — Reusable Logic

Reusable hooks and utilities should be used where appropriate to avoid unnecessary code duplication.

### BR-TECH-005 — Separation of Responsibilities

Business logic, API access, and user interface responsibilities should be separated where appropriate.

### BR-TECH-006 — Routing

The application must provide suitable navigation between its main pages.

### BR-TECH-007 — Error Handling

The application must handle loading states, errors, and invalid data consistently.

### BR-TECH-008 — Build Reliability

The application must pass TypeScript checks and complete its production build successfully.

### BR-TECH-009 — Maintainable Code

The source code should follow a consistent structure and naming convention.

---

## 12. USER EXPERIENCE AND ACCESSIBILITY

### BR-UX-001 — Responsive Interface

The application should work across desktop, tablet, and mobile screen sizes.

### BR-UX-002 — Consistent Design

The application must use a consistent design system and reusable components.

### BR-UX-003 — Theme Support

The application must support light and dark themes.

### BR-UX-004 — Loading States

The application must provide appropriate loading indicators.

### BR-UX-005 — Error States

The application must provide understandable error messages.

### BR-UX-006 — Empty States

The application must display appropriate messages when there is no data to show.

### BR-UX-007 — Success Feedback

Successful operations must provide suitable feedback, such as toast notifications.

### BR-UX-008 — Form Validation

Forms must prevent invalid submissions and display useful validation messages.

### BR-UX-009 — Keyboard Accessibility

Important interactions must be accessible using the keyboard.

### BR-UX-010 — Keyboard Shortcuts

Appropriate keyboard shortcuts should be supported.

### BR-UX-011 — Interface Controls

Dialogs, dropdowns, menus, and other interactive controls must behave correctly.

### BR-UX-012 — Long Titles

The interface must handle long task titles without breaking the layout.

### BR-UX-013 — Missing Data

The interface must handle missing or unavailable data appropriately.

### BR-UX-014 — Accessibility

The application should provide clear visual hierarchy, accessible labels, focus states, and semantic HTML.

### BR-UX-015 — No Browser Alerts

Ordinary application interactions must not rely on browser alerts.

### BR-UX-016 — Working Controls

Every visible interactive control must have a working purpose.

---

## 13. TESTING AND VERIFICATION

### BR-TEST-001 — Task Workflow Testing

Task creation, editing, completion, duplication, archiving, restoring, and deletion must be verified.

### BR-TEST-002 — Subtask Testing

Creating and completing subtasks must be verified.

### BR-TEST-003 — Project Testing

Project and section management operations must be verified.

### BR-TEST-004 — Filter Testing

Multiple filters must work together as expected.

### BR-TEST-005 — Cross-View Testing

Updating a task in one view must be checked against other relevant views.

### BR-TEST-006 — Dependency Testing

Circular dependencies must be rejected, and relevant dependency rules must be verified.

### BR-TEST-007 — Deadline Testing

Overdue tasks and date boundaries must be handled correctly.

### BR-TEST-008 — API Error Testing

Failed API requests must be handled appropriately.

### BR-TEST-009 — Form Validation Testing

Invalid form submissions must be prevented.

### BR-TEST-010 — Persistence Testing

Refreshing the application must not cause successfully saved data to be lost.

### BR-TEST-011 — Import Testing

Invalid imported data must not corrupt existing records.

### BR-TEST-012 — Network and Conflict Testing

Conflicting changes and unavailable network connections must be tested where the selected features require them.

### BR-TEST-013 — Automated Testing

Automated tests must cover important business rules and application workflows.

### BR-TEST-014 — Build Testing

The production build must complete successfully.

### BR-TEST-015 — Feature Verification

A feature must not be considered complete simply because its interface exists or it works once during manual testing.

---

## 14. CURRENT IMPLEMENTATION STATUS

The following is a summary of the main implementation areas completed or worked on.

### 14.1 Implemented Features

- User authentication and profile management.
- Project creation, editing, archiving, and restoring.
- Section creation, editing, and deletion.
- Task creation, editing, duplication, archiving, restoring, and deletion.
- Task status and priority management.
- Task and project data persistence using Supabase.
- Task assignment and team-related functionality.
- Task dependencies and related dependency handling.
- List and Kanban task management.
- Calendar, Dashboard, and Timeline/Gantt views.
- Shared task data across relevant views.
- Keyboard command palette.
- Import and export functionality.
- In-app notifications.
- Audit history.
- Light and dark themes.
- Profile picture upload, cropping, replacement, removal, and display in supported areas.
- Input validation and user feedback.
- Automated tests and production build verification.

### 14.2 Features Requiring Further Verification

The following requirements should only be marked fully implemented after their complete behaviour has been verified:

- Advanced dependency scheduling and conflict handling.
- Recurring task automation.
- Bulk task operations.
- Saved views and customized view restoration.
- Offline support and recovery after network interruptions.
- Real-time synchronization between multiple users.
- Advanced AND/OR filtering.
- Performance with very large task lists.
- Additional keyboard accessibility and shortcut coverage.
- Full import validation and error-handling scenarios.

This status list should be updated as implementation and testing progress.

---

## 15. FINAL ACCEPTANCE AND COMPLETION RULES

### BR-FINAL-001 — End-to-End Functionality

Core requirements must work end to end.

### BR-FINAL-002 — Data Persistence

Data must persist correctly across sessions.

### BR-FINAL-003 — View Consistency

Multiple views must remain consistent with the same underlying data.

### BR-FINAL-004 — Business Rules

Important business rules and relevant edge cases must be handled.

### BR-FINAL-005 — Advanced Features

At least four selected advanced feature areas must be integrated into the application and work in realistic scenarios.

### BR-FINAL-006 — Production Build

The application must build successfully.

### BR-FINAL-007 — Automated Testing

Automated tests must run successfully, and their results must be documented.

### BR-FINAL-008 — Usability

The interface must be usable, responsive, and reasonably polished.

### BR-FINAL-009 — Reproducible Setup

A fresh installation must be possible using the documented setup instructions.

### BR-FINAL-010 — Documentation

The project must include the required setup instructions, architecture information, feature checklist, testing report, and AI usage log.

### BR-FINAL-011 — Explainability

The developer must be able to explain the code, architecture, technical decisions, trade-offs, and known limitations.

### BR-FINAL-012 — No Major Blocking Bugs

There must be no major unresolved bugs that prevent ordinary use.

### BR-FINAL-013 — Functional Controls

A visually impressive interface with nonfunctional controls does not count as a completed application.

### BR-FINAL-014 — Responsible Use of AI

AI-generated code must be integrated, verified, and understood before it is considered completed work.

---

## 16. RULE OF COMPLETION

A feature is considered complete when:

1. Its main functionality works as intended.
2. It is integrated with the appropriate application data.
3. Relevant validation and error handling are included.
4. Data is saved correctly where persistence is required.
5. Important workflows and edge cases have been tested.
6. The developer understands the implementation and can explain how it works.

The quality of the finished system is determined by the correctness, reliability, integration, and usability of its implemented features, rather than simply the number of features or lines of code.
