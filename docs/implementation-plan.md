# Advanced Task Management System — Implementation Plan

## Table of Contents

1. [Development Approach](#1-development-approach)
2. [Initial Scope and MVP](#2-initial-scope-and-mvp)
   - [Minimum Viable Product (MVP)](#21-minimum-viable-product-mvp)
   - [Subsequent Development Stages](#22-subsequent-development-stages)
   - [Scope Management](#23-scope-management)
3. [Technology and Project Setup](#3-technology-and-project-setup)
   - [Step 1: Initialize the Project](#step-1-initialize-the-project)
   - [Step 2: Establish the Development Conventions](#step-2-establish-the-development-conventions)
4. [Database Design and Backend Integration](#4-database-design-and-backend-integration)
   - [Step 3: Design the Database](#step-3-design-the-database)
   - [Step 4: Configure Supabase](#step-4-configure-supabase)
5. [Core Task Management](#5-core-task-management)
   - [Step 5: Implement Basic Task Operations](#step-5-implement-basic-task-operations)
   - [Step 6: Implement Task Validation](#step-6-implement-task-validation)
   - [First End-to-End Workflow](#51-first-end-to-end-workflow--completed)
   - [Significant Problems and Solutions](#52-significant-problems-and-solutions)
   - [Lessons Learned](#53-lessons-learned)
   - [Assumptions and Known Limitations](#54-assumptions-and-known-limitations)
6. [Task Organization and Business Rules](#6-task-organization-and-business-rules)
   - [Step 7: Implement Projects, Sections, and Tags](#step-7-implement-projects-sections-and-tags)
   - [Step 8: Implement Task Status, Priority, and Assignment](#step-8-implement-task-status-priority-and-assignment)
   - [Step 9: Implement Subtasks, Comments, and Progress](#step-9-implement-subtasks-comments-and-progress)
   - [Step 10: Implement Deadlines and Recurring Tasks](#step-10-implement-deadlines-and-recurring-tasks)
7. [Multiple Views](#7-multiple-views)
   - [Step 11: Implement List View](#step-11-implement-list-view)
   - [Step 12: Implement Kanban Board](#step-12-implement-kanban-board)
   - [Step 13: Implement Calendar View](#step-13-implement-calendar-view)
   - [Step 14: Implement Dashboard](#step-14-implement-dashboard)
   - [Step 15: Implement Timeline/Gantt View](#step-15-implement-timelinegantt-view)
8. [Search, Filters, and Advanced Task Operations](#8-search-filters-and-advanced-task-operations)
   - [Step 16: Implement Global Search and Saved Views](#step-16-implement-global-search-and-saved-views)
   - [Step 17: Implement Task Dependencies and Scheduling Rules](#step-17-implement-task-dependencies-and-scheduling-rules)
   - [Step 18: Implement Bulk Operations](#step-18-implement-bulk-operations)
9. [User Experience and Interface Quality](#9-user-experience-and-interface-quality)
   - [Step 19: Improve the Interface](#step-19-improve-the-interface)
10. [Advanced Requirements](#10-advanced-requirements)
    - [Step 20: Implement Keyboard Command Palette](#step-20-implement-keyboard-command-palette)
    - [Step 21: Implement Import and Export](#step-21-implement-import-and-export)
    - [Step 22: Implement Notifications](#step-22-implement-notifications)
    - [Step 23: Implement Audit History](#step-23-implement-audit-history)
11. [Additional Feature](#11-additional-feature)
    - [Step 24: Implement Teams Management](#step-24-implement-teams-management)
12. [Performance Optimization](#12-performance-optimization)
13. [Testing and Quality Assurance](#13-testing-and-quality-assurance)
    - [Testing and Code-Quality Foundation](#131-testing-and-code-quality-foundation)
    - [Step 25: Implement Automated Tests](#step-25-implement-automated-tests)
14. [Additional Improvement - Settings Page](#14-additional-improvement---settings-page)
    - [Step 26: Implement Settings Page and User Preferences](#step-26-implement-settings-page-and-user-preferences)
    - [Step 27: Enhance Profile Settings with Profile Picture Management](#step-27-enhance-profile-settings-with-profile-picture-management)
15. [Final Verification and Documentation](#14-final-verification-and-documentation)
    - [Step 28: Prepare the Application for Evaluation](#step-28-prepare-the-application-for-evaluation)
16. [Independent, AI-Assisted Development Workflow](#15-independent-ai-assisted-development-workflow)
17. [Implementation Priority](#16-implementation-priority)
    - [Development Approach (Using the SDLC Method)](#development-approach-using-the-sdlc-method)

## 1. Development Approach

The application will be developed incrementally, starting with the project foundation and core task management functionality before progressing to advanced features.

The development process will follow these principles:

- Implement one manageable feature at a time.
- Complete and test each stage before moving to the next.
- Establish reliable data models and business rules before building complex views.
- Reuse components, hooks, utilities, and services where appropriate.
- Use AI assistance to support implementation, debugging, learning, and code review while maintaining an understanding of the codebase.
- Avoid introducing unnecessary libraries or advanced techniques before they are needed.

## 2. Initial Scope and MVP

### 2.1 Minimum Viable Product (MVP)

The initial development stage focuses on establishing a functional task management foundation with persistent data, reliable task operations, basic project organization, and a usable interface.

The initial MVP foundation includes:

- React, TypeScript, Vite, and React Router setup.
- Supabase database integration and persistent data storage.
- Project management, including creation, editing, archiving and restoration.
- Section management within projects.
- Core task operations: create, view, edit, duplicate, archive, restore and delete.
- Task titles, descriptions, statuses, priorities, start dates and due dates.
- Task organization through project and section assignments.
- A basic List view with project filtering and section grouping.
- Inline task status and priority updates.
- Form validation and appropriate loading, error, empty and success states.
- Confirmation and undo safeguards for destructive operations.
- Testing and code-quality foundation using TypeScript, ESLint, Prettier, Vitest and React Testing Library.

The initial foundation is considered established when users can manage projects, sections and tasks, save changes to Supabase, retrieve persisted records and maintain correct relationships between the records after refreshing the application.

Additional features beyond the initial MVP, including Calendar, Dashboard, Timeline/Gantt, import and export, notifications, command-palette functionality, and expanded automated test coverage, are implemented progressively in subsequent stages.

### 2.2 Subsequent Development Stages

After the MVP is working reliably, additional features will be implemented in stages.

**Stage 2: Task Organization and Multiple Views**

- Subtasks, nested checklists, comments, assignments, and activity history.
- Kanban Board and Calendar views.
- Combined filters, grouping, and saved views.
- Recurring tasks and bulk operations.
- Task dependencies and scheduling conflict detection.
- Timeline or Gantt view.

**Stage 3: Advanced Features**

- Import and export of validated project data.
- Audit history and in-app notifications.
- Keyboard command palette.
- Additional undo functionality and advanced scheduling interactions.

**Stage 4: Quality Assurance and Finalization**

- Complete the required automated tests.
- Improve responsive design, accessibility, and interface consistency.
- Verify database security and access policies.
- Test error handling, edge cases, and data persistence.
- Finalize setup instructions and technical documentation.

### 2.3 Scope Management

- The MVP defines the initial implementation priority rather than removing requirements from the overall project.
- All required features will remain tracked in the implementation plan. Features will be implemented progressively according to their dependencies, complexity, and importance.
- Each feature must satisfy its acceptance criteria and relevant tests before it is considered complete. The implementation plan may be refined when technical decisions or edge cases require further clarification.

## 3. Technology and Project Setup

### Step 1: Initialize the Project

1. Set up the React and TypeScript project using Vite.
2. Enable TypeScript strict mode and verify that the initial project builds successfully.
3. Install and configure React Router for application navigation.
4. Establish a consistent folder structure for pages, components, types, hooks, services, utilities, validation schemas, and tests.
5. Configure Git for version control and create an initial project checkpoint.
6. Establish a basic application layout with navigation and a main content area.
7. Configure initial testing and code-quality tools.
   **Completion criteria:** The application runs locally, routes load correctly, and the project structure supports further development.

**Implementation and Verification:**

- Initialized the React and TypeScript application using Vite.
- Configured TypeScript strict checking and React Router.
- Established the application folder structure for pages, components, API operations, hooks, state, types, logic, utilities, styles, and tests.
- Configured Git version control and the development workflow.
- Established the application layout and navigation.
- Configured the initial testing and code-quality tools.

**Status: Completed**

**Outcome:** The application foundation is established and supports the subsequent feature implementation.

### Step 2: Establish the Development Conventions

1. Define naming conventions and component responsibilities.
2. Decide how API requests, loading states, errors, and notifications will be handled.
3. Define the initial TypeScript types for core entities.
4. Identify reusable UI components, such as buttons, inputs, dialogs, dropdowns, and task cards.
5. Establish a consistent approach to environment variables and configuration.
6. Configure ESLint for code-quality checks and Prettier for consistent code formatting.
7. Establish automated testing conventions using Vitest and React Testing Library.
   **Completion criteria:** The project has clear development conventions that can be followed throughout implementation.

**Implementation and Verification:**

- Established consistent naming conventions and component responsibilities.
- Separated API operations, shared types, application state, reusable components, hooks, and business logic.
- Configured environment variables for application and Supabase configuration.
- Configured ESLint and Prettier.
- Configured Vitest, jsdom, and React Testing Library for automated component testing.

**Status: Completed**

**Outcome:** Development conventions and code-quality tools are established and used throughout the project.

## 4. Database Design and Backend Integration

### Step 3: Design the Database

Use Supabase as the managed backend and PostgreSQL as the database.
Design the initial database schema to support:

- Users and user-related settings.
- Projects and project sections.
- Tasks and subtasks.
- Tags and task-tag relationships.
- Task assignments.
- Task dependencies.
- Comments and activity history.
- Saved views and relevant preferences.
- Recurring-task configuration and notifications where required.

Define appropriate primary keys, foreign keys, relationships, constraints, and indexes.

Determine how task deletion, project archiving, dependent tasks, and historical records should be handled before implementing those operations.

**Completion criteria:** The database schema supports the required relationships and has documented rules for important data operations.

**Implementation and Verification:**

- Designed the Supabase PostgreSQL database with 12 tables for the application's core entities and relationships.
- Established relationships for users, projects, sections, tasks, tags, assignments, dependencies, comments, saved views, and related records.
- Configured the required primary keys, foreign keys, constraints, and supporting database structure.
- Defined data-handling rules for task deletion, project archiving, section deletion, and related records.
- Documented the important application rules in the existing business-rules document.

**Status: Completed**

**Outcome:** The database structure and documented business rules provide the data foundation used by the application.

### Step 4: Configure Supabase

1. Create the Supabase project.
2. Create and apply database schema migrations.
3. Configure Row Level Security (RLS) and appropriate access policies.
4. Set up the Supabase client in the React application using environment variables.
5. Create sample projects, tasks, and related records for development and evaluation.
6. Implement a basic service for retrieving and creating tasks.
7. Test database operations and confirm that data persists after refreshing the application.

Authentication should be implemented as part of the initial foundation if the application requires individual user accounts and team access. Use Supabase Auth or another suitable established solution, with appropriate authorization policies.

Never expose secret or service-role keys in frontend code.

**Completion criteria:** The application can securely access the database, retrieve sample data, create records, and retain data beyond a single browser session.

**Implementation and Verification:**

- Created and configured the Supabase project and database schema.
- Configured Row Level Security (RLS) and database access policies.
- Integrated the Supabase client into the React application using environment variables.
- Configured Supabase Auth for user registration, login, and logout.
- Implemented the user profile creation trigger and verified its behavior.
- Connected application API operations to Supabase for retrieving and managing records.
- Verified database persistence through application workflows and browser refreshes.

**Status: Completed**

**Outcome:** The application is connected to Supabase, authentication is configured, and the database supports persistent application data.

## 5. Core Task Management

### Step 5: Implement Basic Task Operations

Begin with the essential task workflow before adding advanced functionality.

1. Define the TypeScript task model and required fields.
2. Build a task list that displays records retrieved from Supabase.
3. Implement task creation using a form.
4. Implement task editing and saving.
5. Implement task deletion with confirmation and undo.
6. Implement task duplication and archiving.
7. Allow users to change task status and priority.
8. Add loading indicators, empty states, success feedback, and error handling.
   Task fields should include a title, description, status, priority, start date, due date, project, section, assignee, and other relevant relationships.
   **Completion criteria:** Users can create, view, edit, duplicate, archive, and delete tasks, with changes persisted correctly.

**Implementation and Verification:**

- Implemented project creation, editing, archiving, and restoration.
- Implemented section creation, editing, and deletion within projects.
- Implemented task creation, viewing, editing, duplication, archiving, restoration, and deletion.
- Implemented task fields including title, description, status, priority, start date, due date, project, and section.
- Added task form draft persistence and validation for relevant task fields.
- Implemented confirmation and undo feedback for supported destructive operations.
- Verified that project, section, and task changes persist through Supabase and remain available after refreshing the application.

**Status: Completed**

**Outcome:** The core project, section, and task workflow is implemented and connected to persistent database operations.

### Step 6: Implement Task Validation

1. Define the required and optional task fields.
2. Implement reusable TypeScript validation functions for task forms.
3. Validate required fields, supported statuses, priority values, and date constraints.
4. Display useful validation messages near the relevant fields.
5. Prevent invalid submissions from reaching the database.
6. Ensure that important business rules are also enforced where necessary by the backend.
   **Completion criteria:** Invalid task data is rejected with clear feedback, and valid data can be saved successfully.

**Implementation and Verification:**

- Implemented reusable TypeScript validation functions for task-related business rules.
- Validated required task information and supported status and priority values.
- Added date validation, including preventing a due date from preceding the start date.
- Added validation feedback to relevant forms.
- Reused validation and business-rule functions in task operations where appropriate.
- Validation is implemented with TypeScript functions.
- Verified task form behavior and TypeScript compilation during implementation.

**Status: Completed**

**Outcome:** Task validation is handled through reusable TypeScript logic and form-level feedback.

### 5.1 First End-to-End Workflow — Completed

The first end-to-end workflow was implemented to verify that the frontend, application logic, Supabase integration, and database work together correctly.

The completed workflow covers:
**Project Management**

- Create, edit, archive, and restore projects.
- Configure project information and dates.
- Persist project records.

**Section Management**

- Create, edit, and delete sections.
- Associate sections with the correct projects.
- Preserve tasks when their assigned section is deleted.

**Task Management**

- Create, edit, duplicate, archive, restore, and delete tasks.
- Manage task titles, descriptions, statuses, priorities, and dates.
- Assign tasks to projects and sections.
- Update task status and priority directly from the List view.

**Database Integration**

- Retrieve and save task, project, and section records through Supabase.
- Maintain the correct project and section relationships.
- Verify that changes persist after refreshing the application.

**Verification**

- Verify multiple projects and their respective sections.
- Verify task creation and assignment.
- Verify editing and database relationships.
- Verify data persistence.
- Verify section deletion without deleting associated tasks.
- Check validation, error handling, loading and success feedback.
- Run TypeScript checks using `npx tsc -b`.
- Inspect browser console errors and resolve a React maximum update depth error caused by repeated state updates in `ListPage.tsx`.

**Outcome:** The initial project, section, and task management workflow was implemented and manually verified. Subsequent development expanded this foundation with additional task-management features and views, as recorded in the later implementation steps.

### 5.2 Significant Problems and Solutions

**Issue: React Maximum Update Depth Exceeded**

- **Problem:** The browser console displayed a React `Maximum update depth exceeded` error in `ListPage.tsx`.
- **Cause:** A `useEffect` depended on `deleteMenuPosition`, while calling `updateDeleteMenuPosition()`, which updated that same state. This caused the effect to run repeatedly.
- **Attempted solution:** Reviewed the affected `useEffect` and its dependencies to identify the repeated state update.
- **Resolution:** Removed `deleteMenuPosition` from the effect's dependency array, leaving `taskPendingDelete` as its dependency.
- **Verification:** Checked the browser console again and confirmed that the error no longer appeared.

**Outcome:** The repeated state update was resolved, and the List view no longer produced the React maximum update depth error.

### 5.3 Lessons Learned

- **React state and effects:** Understand how state updates trigger re-renders and how `useEffect` dependencies affect execution.
- **Debugging:** Investigate the cause of an error instead of only changing code until it disappears.
- **Database relationships:** Verify that projects, sections, and tasks maintain the correct relationships when records are created, edited, or deleted.
- **Data persistence:** Confirm that changes are saved to Supabase and remain available after refreshing the application.
- **Incremental development:** Implement and verify one workflow at a time before moving on to more complex features.
- **Code quality:** Use TypeScript checks and browser console inspection to identify and resolve issues during development.
- **AI-assisted development:** Review AI suggestions, understand the proposed changes, and verify that the solution works before integrating it.
- **Automated testing:** Learn how to test React components, verify rendered content, and simulate user interactions using React Testing Library.
- **Code quality tools:** Use ESLint to identify potential code issues and Prettier to maintain consistent formatting.
- **Test verification:** Run automated tests regularly to verify expected component behavior and catch regressions.

### 5.4 Assumptions and Known Limitations

**Current Assumptions**

- Each task belongs to a project.
- A task may be assigned to a section within its project.
- Deleting a section does not delete its tasks; the affected tasks remain available without their previous section assignment.
- Archiving a project preserves its historical records.
- Task deletion and archiving are separate operations.
- Destructive task operations support undo where implemented.

**Current Limitations**

- Task assignment, tags, subtasks, comments, and task activity history have been implemented, additional verification and automated test coverage may still be expanded.
- List View functionality, including search, sorting, filtering, grouping, pagination or efficient rendering, and saved views, has been implemented.
- The Kanban Board has been implemented and manually verified. Calendar, Dashboard, and Timeline/Gantt views remain pending.
- Task dependency relationships and dependency-aware status validation have been implemented. Further scheduling-conflict handling and dependency-related edge cases remain subject to verification.
- Deadline fields, date validation, and recurrence configuration are implemented. Full recurring-task occurrence generation and date-boundary verification remain outstanding.
- Testing and code-quality tools have been configured, and initial Toast component tests have been implemented.
- Automated tests for task logic, database integration, other components, and end-to-end workflows remain to be expanded.

These limitations will be addressed progressively in the subsequent development stages.

## 6. Task Organization and Business Rules

### Step 7: Implement Projects, Sections, and Tags

1. Create and manage multiple projects.
2. Support project descriptions, colors, and dates.
3. Create and manage sections within projects.
4. Create and manage tags and assign them to tasks.
5. Allow tasks to be filtered across projects.
6. Display project-level completion progress.
7. Support project archiving without losing historical records.
8. Preserve relevant interface state when switching between projects.
   **Completion criteria:** Tasks can be organized and retrieved consistently across projects, sections, and tags.

**Implementation and Verification:**

- Implemented multiple project management, including project details, colors, dates, archiving, and restoration.
- Implemented section management within projects, including create, edit, and delete operations.
- Preserved tasks when their assigned section is deleted.
- Implemented tag creation and management, including assigning tags to tasks.
- Added project-level progress information.
- Verified project and section relationships and persisted changes through the application.

**Outcome:** Projects, sections, and tags provide the organizational structure used by task-related views.

### Step 8: Implement Task Status, Priority, and Assignment

1. Support Backlog, To Do, In Progress, In Review, and Done statuses.
2. Support Low, Medium, High, and Urgent priorities.
3. Implement task assignment to users or team members.
4. Define valid status transitions and any restrictions.
5. Ensure status, priority, and assignment changes persist correctly.
   **Completion criteria:** Task attributes can be updated reliably, and invalid transitions are handled appropriately.

**Implementation and Verification:**

- Implemented the five supported task statuses: Backlog, To Do, In Progress, In Review, and Done.
- Implemented the four supported priority levels: Low, Medium, High, and Urgent.
- Implemented task assignment to users.
- Added status and priority updates through the relevant task interfaces.
- Implemented dependency-aware status validation so unresolved prerequisite tasks can prevent a task from being marked Done.
- Verified that supported task attribute changes are persisted and reflected in the application.

**Outcome:** Task status, priority, and assignment information can be managed using shared task data and business rules.

### Step 9: Implement Subtasks, Comments, and Progress

1. Allow users to create subtasks and nested checklists.
2. Define how parent and child task completion should interact.
3. Calculate task completion percentages using consistent rules.
4. Allow users to add comments to tasks.
5. Record important task activities, including creation, updates, completion, and deletion where appropriate.
   **Completion criteria:** Subtasks, comments, progress indicators, and activity records reflect the underlying data accurately.

**Implementation and Verification:**

- Implemented parent-task and subtask relationships.
- Implemented task checklist items, including creating, editing, toggling, and deleting checklist items.
- Added task progress calculations based on completed subtasks or checklist items where applicable.
- Implemented task comments and their related API operations and interface components.
- Implemented task activity and audit-history functionality.
- Verified relevant task interactions and TypeScript compilation during implementation.

**Outcome:** Tasks support additional collaboration and progress information through subtasks, checklists, comments, and activity records.

### Step 10: Implement Deadlines and Recurring Tasks

1. Identify overdue tasks and tasks approaching their deadlines.
2. Implement recurring-task rules for daily, weekly, and monthly schedules.
3. Define when the next occurrence is generated and how completed occurrences are handled.
4. Handle missing dates, invalid date ranges, month-end schedules, and date boundaries.
5. Apply consistent date and time handling throughout the application.
   **Completion criteria:** Deadlines, overdue indicators, and recurring schedules behave consistently across relevant views.

**Implementation and Verification:**

- Implemented task start-date and due-date fields and date-related validation.
- Added date display and handling in relevant task interfaces.
- Implemented recurrence selection and reusable recurrence-rule logic.
- Verified the relevant date and recurrence interfaces during implementation.

**Outcome:** Task date handling and recurrence configuration are implemented. Full recurring-task scheduling behavior remains subject to further verification.

## 7. Multiple Views

All views must use the same underlying task data and business rules. Changes made in one view must be reflected in the others.

### Step 11: Implement List View

1. Display tasks in a structured list.
2. Add sortable columns and filtering by project, status, priority, assignee, tag, and date.
3. Implement search by task title and description.
4. Support grouping by status, priority, project, or assignee.
5. Add pagination or another suitable approach for larger task lists.
   **Completion criteria:** Users can find, sort, group, filter, and manage tasks efficiently.

**Implementation and Verification:**

- Implemented the structured List View with sortable columns.
- Implemented task search by title and description.
- Implemented filtering by relevant task attributes, including project, status, priority, assignee, tag, and date.
- Implemented combined filters and grouping by supported task attributes.
- Implemented pagination and efficient task-list rendering.
- Implemented saved views with support for saving filters, sorting, grouping, and layout preferences.
- Implemented saved-view renaming, editing, and deletion.
- Verified List View behavior and saved-view persistence through browser interactions and refreshes.

**Outcome:** The List View supports task discovery, organization, and reusable saved configurations.

### Step 12: Implement Kanban Board

1. Display tasks in columns based on their status.
2. Allow users to move tasks between columns using drag and drop.
3. Persist status changes to Supabase.
4. Update relevant views when a task changes.
5. Handle invalid status transitions and unresolved dependencies.
   **Completion criteria:** Tasks can be managed visually, and status changes remain consistent across the application.

**Implementation and Verification:**

- Created the Board page and connected it to the application route.
- Implemented five status-based columns: Backlog, To Do, In Progress, In Review, and Done.
- Displayed active tasks in their corresponding status columns using the shared Task type and application state.
- Integrated `@dnd-kit/react` for drag-and-drop interactions.
- Implemented draggable task cards and valid status-column drop targets.
- Reused the existing `editTask()` operation to validate and persist task status changes.
- Reused dependency validation to prevent invalid completion when prerequisite tasks remain unresolved.
- Updated shared task state after successful status changes.
- Verified Supabase persistence, failed-update handling, and synchronization with List View.
- Verified loading, error, empty, and success states.
- Tested keyboard accessibility, responsive layouts, and light and dark themes.
- Completed all 20 items in the Kanban implementation checklist.
- Ran `npx tsc -b`, `npm run build`, and `npm run format:check` successfully.

**Outcome:** The Kanban Board is implemented and manually verified. Task status changes are persisted and synchronized with other relevant views. The production build reports a bundle-size warning for a JavaScript chunk larger than 500 kB; the build itself completes successfully.

### Step 13: Implement Calendar View

1. Display tasks according to their due dates.
2. Support month and week navigation.
3. Highlight overdue tasks and upcoming deadlines.
4. Allow users to open tasks and modify their dates.
5. Handle date changes and invalid date ranges appropriately.
   **Completion criteria:** Calendar entries reflect saved task dates and remain synchronized with other views.

**Implementation and Verification:**

- Created the Calendar page and connected it to the application route.
- Installed and configured FullCalendar for React.
- Connected Calendar View to the existing shared application state.
- Displayed active tasks according to their due dates.
- Implemented Month View and Week View.
- Added previous, next and Today navigation controls.
- Implemented overdue and upcoming deadline indicators, using red and amber highlighting respectively.
- Ensured completed tasks were excluded from overdue and upcoming deadline highlighting.
- Integrated the existing TaskDialog to allow users to open tasks and modify their dates.
- Reused the existing updateTask() operation to save modified due dates to Supabase.
- Updated shared task state after successful date changes.
- Implemented date validation to prevent invalid date ranges.
- Integrated drag-and-drop interactions using @fullcalendar/react/interaction.
- Allowed users to reschedule tasks by dragging them to another date in both Month View and Week View.
- Persisted rescheduled due dates to Supabase and synchronized the changes with other relevant views.
- Implemented success notifications displaying the task name, original due date and new due date.
- Implemented failed-update handling to restore the task to its original calendar position and display an error notification.
- Verified that successful date changes remained after refreshing the application.
- Verified empty, loading and error states.
- Tested overdue and upcoming deadlines, date boundaries and invalid date ranges.
- Tested light and dark themes.
- Tested responsive layouts on desktop, tablet and mobile devices in portrait and landscape orientations.
- Added a mobile guidance note recommending landscape orientation for clearer date visibility in Week View.
- Completed all 6 parts of the Calendar View implementation checklist.

**Outcome**: The Calendar View is implemented and manually verified. Users can view tasks by month or week, open and edit tasks, and reschedule tasks using drag-and-drop. Date changes are persisted in Supabase and synchronized with the shared application state. Failed updates restore the original calendar position without changing the selected theme.

### Step 14: Implement Dashboard

1. Display total tasks and completion statistics.
2. Show overdue tasks and upcoming deadlines.
3. Visualize task distribution by status and priority.
4. Display meaningful project progress indicators.
5. Handle empty datasets and loading or error states.
   **Completion criteria:** Dashboard summaries accurately reflect the underlying task data.

**Implementation and Verification:**

- Reviewed the Dashboard requirements in the internship assignment booklet.
- Reviewed the existing Dashboard implementation and shared application state before making changes.
- Implemented task statistics to display total tasks and completion information.
- Added completion progress indicators to communicate task completion percentages.
- Implemented overdue and upcoming task summaries, including their respective task counts.
- Ensured Dashboard statistics exclude archived and deleted tasks where applicable.
- Preserved the existing project-filtering behaviour.
- Implemented task distribution visualisations by status and priority using Recharts.
- Added Bar Chart and Donut Chart selection controls for both status and priority distributions.
- Applied consistent colours to the respective task statuses and priority levels.
- Displayed task counts on the bar charts.
- Displayed the total number of active tasks in the centre of the donut charts.
- Adjusted donut chart sizing and layout to improve consistency across different screen sizes.
- Removed unwanted white outline lines around donut chart segments.
- Implemented project progress indicators to show progress across projects.
- Implemented and reviewed empty, loading and error states.
- Connected Dashboard information to the existing shared application state.
- Verified that task updates made in List View were reflected in Board, Calendar, Timeline and Dashboard.
- Tested the Dashboard using realistic data across multiple projects, task statuses and priority levels.
- Verified completed-task handling and the accuracy of overdue and upcoming task counts.
- Tested light and dark themes.
- Tested responsive layouts on desktop, mobile and iPad Pro 13-inch portrait (1032 × 1376).
- Adjusted the chart layout for narrower tablet screens to prevent inconsistent sizing and layout issues.
- Verified TypeScript compilation using `npx tsc -b`.
- Ran ESLint using `npm run lint` and confirmed that no errors were reported.
- Verified the production build using `npm run build`.
- Reviewed the production build output and confirmed that the application built successfully despite a JavaScript bundle-size warning.
- Completed all parts of the Dashboard implementation and integration verification checklist.

**Outcome**: The Dashboard is implemented and manually verified. It displays task and completion statistics, overdue and upcoming deadlines, task distributions by status and priority, and project progress indicators. The charts support Bar Chart and Donut Chart presentations with consistent category colours and displayed values. Dashboard information uses the shared application state and remains synchronized with relevant views. Empty, loading and error states, themes, responsive layouts and realistic task data were also checked. TypeScript compilation, linting and the production build completed successfully. The production build reported a bundle-size warning, but no build failure occurred.

### Step 15: Implement Timeline/Gantt View

1. Display tasks according to their start and end dates.
2. Visualize task durations and dependency relationships.
3. Identify overlapping schedules and scheduling conflicts.
4. Support reasonable timeline navigation.
5. Allow users to reschedule tasks through appropriate interactions.
6. Update relevant views after changes.
   **Completion criteria:** Users can understand task schedules, identify conflicts, and make changes without creating inconsistent data.

**Implementation and Verification:**

- Reviewed the Timeline or Gantt View requirements in the internship assignment booklet.
- Reviewed the existing task management architecture, shared application state and task dependency implementation before making changes.
- Integrated `@jaeungkim/gantt-chart` to provide the Timeline or Gantt View.
- Implemented task duration bars using task start dates and due dates.
- Displayed task schedules according to their respective start and end dates.
- Implemented Finish-to-Start dependency arrows to visualize relationships between dependent tasks.
- Added a dependency legend to explain the dependency connectors.
- Implemented scheduling conflict detection based on task dependencies.
- Added validation to prevent tasks from being rescheduled in a way that violates dependency requirements.
- Implemented circular dependency prevention to avoid invalid dependency relationships.
- Implemented overlapping schedule detection for tasks assigned to the same user.
- Added an assigned-user workload summary to identify overlapping task schedules.
- Implemented visual conflict indicators using red striped task bars to highlight dependency scheduling conflicts.
- Added conflict warning summaries to communicate detected scheduling issues.
- Implemented a Move Start interaction to assist with resolving scheduling conflicts.
- Implemented Today and Fit controls for timeline navigation.
- Added Day, Week, Month, Quarter and Year timeline scale options.
- Implemented timeline navigation through scrolling and zooming.
- Enabled task rescheduling through drag-and-drop interactions.
- Enabled task duration adjustments through resizing task bars.
- Implemented keyboard-based rescheduling using the left and right arrow keys, including Shift + left/right arrow keys to adjust due dates.
- Connected timeline task updates to the existing shared application state through StateContext.
- Integrated task date updates with the existing `useTasks.editTask` functionality to maintain Supabase persistence.
- Implemented date validation and error handling to prevent invalid scheduling updates.
- Added error rollback to restore the previous task dates when an update fails.
- Ensured dependency relationships remain consistent when tasks are rescheduled.
- Verified that task updates made in Timeline View were reflected in List View, Board View, Calendar View and Dashboard.
- Verified that task schedule changes persisted after refreshing the application.
- Implemented appropriate loading, error and empty states.
- Applied consistent styling for task bars, dependency connectors, conflict warnings and workload summaries.
- Added light and dark theme styling using the existing application theme variables.
- Implemented responsive layouts with appropriate wrapping and stacking for narrower screens.
- Added focus states to improve keyboard accessibility.
- Verified task duration calculations and dependency visualisation.
- Tested overlapping schedules and dependency scheduling conflict detection.
- Tested timeline navigation, task dragging, task resizing and keyboard-based rescheduling.
- Verified that invalid dependency updates and circular dependencies were rejected.
- Tested date persistence, error handling and rollback behaviour.
- Verified that updates remained synchronized across the relevant application views.
- Verified TypeScript compilation and the production build using `npm run build`.
- Reviewed the production build output and confirmed that the application built successfully despite a JavaScript bundle-size warning.
- Completed all parts of the Timeline or Gantt View implementation and integration verification checklist.

**Outcome**: The Timeline or Gantt View is implemented and manually verified. It displays task durations, start and end dates, and Finish-to-Start dependency relationships. It identifies overlapping schedules and dependency scheduling conflicts through visual indicators and workload summaries. Users can navigate the timeline using Today, Fit and different time-scale controls, and reschedule tasks through dragging, resizing and keyboard interactions. Scheduling changes are validated, persisted through the existing application state and synchronized with List View, Board View, Calendar View and Dashboard. Light and dark themes, responsive layouts, error handling, dependency validation and persistence after refreshing were also checked. TypeScript compilation and the production build completed successfully. The production build reported a JavaScript bundle-size warning, but no build failure occurred.

## 8. Search, Filters, and Advanced Task Operations

### Step 16: Implement Global Search and Saved Views

1. Provide global task search.
2. Allow multiple filters to be combined.
3. Support sorting and grouping.
4. Allow users to save custom views with selected filters, sorting, grouping, and layout.
5. Allow saved views to be renamed, edited, and deleted.
6. Preserve relevant view state when navigating between pages.
7. Handle empty results and invalid filter combinations gracefully.
   **Completion criteria:** Users can create, save, retrieve, and manage custom task views reliably.

**Implementation and Verification:**

1. Implemented global task search to allow users to find tasks across the application.
2. Implemented combined task filters to narrow down results using multiple criteria.
3. Implemented task sorting and grouping to organize task lists.
4. Implemented saved views with support for storing selected filters, sorting, grouping, and layout preferences.
5. Implemented saved view management, including creating, retrieving, renaming, editing, and deleting saved views.
6. Implemented restoration of saved view configurations when reopening saved views.
7. Preserved relevant search, filter, sorting, grouping, and layout states when navigating between supported pages.
8. Implemented empty result handling and validation for unsupported or invalid filter combinations.
9. Verified global search, combined filters, sorting, grouping, saved view creation, editing, renaming, retrieval, and deletion.
10. Verified that saved view configurations are restored correctly and that empty search and filter results are handled appropriately.

**Outcome:** Successfully implemented and verified global task search, combined filtering, sorting, grouping, and saved views. Users can create and manage custom task views, preserve their preferred configurations, and retrieve previously saved views reliably.

### Step 17: Implement Task Dependencies and Scheduling Rules

1. Allow one task to depend on another.
2. Display dependency relationships clearly.
3. Prevent circular dependencies.
4. Define when unresolved dependencies should prevent a task from becoming ready or completed.
5. Detect schedule conflicts between dependent tasks.
6. Handle rescheduling and related date updates.
7. Define what happens when a task with dependents is deleted or archived.
8. Test dependency changes, missing dates, and conflicting schedules.
   **Completion criteria:** Dependency relationships remain valid, scheduling conflicts are handled consistently, and invalid dependency chains cannot be saved.

**Implementation and Verification:**

1. Implemented task dependency management to establish relationships between prerequisite tasks and dependent tasks.
2. Integrated dependency information with the existing task management system.
3. Implemented dependency validation to prevent invalid dependency relationships and circular dependency chains.
4. Implemented dependency status checks to handle unresolved prerequisites according to the defined task completion rules.
5. Implemented dependency relationship displays to help users understand task dependencies.
6. Implemented scheduling conflict detection for dependent tasks with incompatible dates.
7. Implemented handling of task rescheduling while maintaining dependency and scheduling consistency.
8. Defined and implemented appropriate handling for dependent tasks when prerequisite tasks are deleted or archived.
9. Implemented validation for missing dates, invalid dependency changes, and conflicting schedules.
10. Tested dependency creation, modification, removal, circular dependency prevention, unresolved dependencies, and scheduling conflict handling.
11. Verified that invalid dependency relationships cannot be saved and that dependency information remains consistent after relevant task operations.

**Outcome:** Successfully implemented and verified task dependency management and scheduling rules. Task relationships are maintained consistently, invalid dependency chains are prevented, and scheduling conflicts are handled according to the defined rules.

### Step 18: Implement Bulk Operations

1. Allow users to select multiple tasks.
2. Support bulk updates for appropriate task fields.
3. Validate selected records before applying changes.
4. Provide confirmation for destructive operations.
5. Handle partial failures and report which operations succeeded or failed.
6. Provide undo functionality where practical, with clear rules for reversible actions.
   **Completion criteria:** Bulk operations work reliably without silently losing data or leaving records in inconsistent states.

**Implementation and Verification:**

1. Implemented multiple task selection to allow users to perform operations on several tasks simultaneously.
2. Implemented bulk task updates for supported task fields.
3. Integrated bulk operations with the existing task management functions and application state.
4. Implemented validation to check selected tasks before applying bulk changes.
5. Implemented confirmation handling for destructive bulk operations.
6. Implemented error handling for failed bulk operations and appropriate feedback for unsuccessful changes.
7. Implemented handling of partial operation failures to prevent unsuccessful operations from being silently ignored.
8. Integrated undo functionality for supported reversible bulk operations.
9. Integrated success and error notifications to communicate bulk operation results.
10. Tested multiple task selection, bulk updates, validation, destructive operation confirmation, and undo functionality.
11. Verified that bulk operations maintain consistent task data and provide appropriate feedback when operations fail.

**Outcome:** Successfully implemented and verified bulk task operations. Users can select multiple tasks, apply supported changes efficiently, and receive appropriate feedback when operations succeed or fail. Validation, confirmation, and undo functionality help maintain data consistency and prevent unintended changes.

## 9. User Experience and Interface Quality

### Step 19: Improve the Interface

1. Establish a consistent design system with reusable components.
2. Implement responsive layouts for desktop, tablet, and mobile.
3. Add light and dark themes.
4. Ensure forms, dialogs, dropdowns, menus, and buttons behave correctly.
5. Provide consistent loading, success, error, and empty states.
6. Add accessible labels, keyboard navigation, visible focus states, and semantic HTML.
7. Handle long task titles, missing data, and large task lists.
8. Replace browser alerts with appropriate dialogs, inline feedback, or toast notifications.
9. Verify that every visible control has a working purpose.
   **Completion criteria:** The interface is consistent, responsive, accessible, and provides clear feedback during user interactions.

**Implementation and Verification:**

1. Established consistent interface styling using reusable components, shared CSS variables, typography, spacing, and theme-related styling.
2. Implemented responsive layouts to support desktop, tablet, and mobile screen sizes.
3. Implemented light and dark themes with consistent styling across the application.
4. Improved the behavior and consistency of forms, dialogs, dropdowns, menus, and interactive buttons.
5. Integrated consistent loading indicators, success messages, error feedback, and empty states across relevant application pages.
6. Improved accessibility through appropriate labels, semantic HTML, keyboard navigation, and visible focus states.
7. Improved interface handling for long task titles, missing values, and large task lists.
8. Replaced ordinary browser alert interactions with appropriate dialogs, inline validation messages, and toast notifications.
9. Improved visual consistency and interaction behavior across Dashboard, List, Board, Calendar, Timeline, Projects, and Team pages.
10. Verified light and dark theme behavior, responsive layouts, form interactions, dialogs, dropdowns, menus, and notification feedback.
11. Verified that visible interactive controls perform their intended functions and that errors and empty states are handled appropriately.

**Outcome:** Successfully improved the overall application interface by establishing consistent styling, responsive layouts, light and dark themes, accessible interactions, and standardized feedback. The application provides a more consistent and user-friendly experience across its main pages and interactive components.

## 10. Advanced Requirements

### Step 20: Implement Keyboard Command Palette

1. Define the supported keyboard shortcut for opening the command palette.
2. Provide searchable commands for navigation and task operations.
3. Support keyboard-based selection and execution.
4. Validate commands before performing operations.
5. Handle unavailable actions and provide clear feedback.
   **Completion criteria:** Users can find and execute supported commands through the keyboard without relying entirely on mouse navigation.

**Implementation and Verification:**

1. Implemented `CommandPalette.tsx` with `Ctrl + K` to open and `Escape` to close the command palette.
2. Integrated the global command palette overlay into `App.tsx`.
3. Defined searchable navigation commands for Dashboard, List, Board, Calendar, Timeline, Projects, Team and Audit History.
4. Implemented task operation commands for Create, Edit, Duplicate, Archive, Restore Archived, and Delete.
5. Implemented command searching, matching results, and empty search result handling.
6. Implemented keyboard navigation using `Arrow Up`, `Arrow Down`, and `Enter` to select and execute commands.
7. Integrated task operations with `StateContext` and existing task management functions.
8. Added command validation and handling for unavailable actions.
9. Integrated appropriate success and error feedback through `ToastContext` and existing task operation functions.
10. Tested command palette opening and closing, searching, empty results, keyboard navigation, navigation commands, and all supported task operations.
11. Verified that unavailable actions and failed operations display appropriate feedback without breaking the command palette.
12. Verified code quality and production readiness using ESLint, formatting checks, and a successful production build.

**Outcome:** Successfully implemented and verified a keyboard-accessible command palette that allows users to search for navigation and task operation commands, select and execute supported actions using the keyboard, and receive appropriate feedback when actions are unavailable or operations fail. The command palette integrates with the existing application functionality without relying entirely on mouse navigation.

### Step 21: Implement Import and Export

1. Export relevant project and task data in JSON or CSV format.
2. Define supported import formats and required fields.
3. Validate imported data before modifying existing records.
4. Detect invalid relationships, duplicate records, and unsupported values.
5. Provide useful import error messages.
6. Ensure failed imports do not corrupt existing data.
   **Completion criteria:** Valid data can be exported and imported, while invalid data is rejected safely without corruping existing records.

**Implementation and Verification:**

1. Implemented a dedicated Import/Export page with JSON and CSV export controls and file-import areas.
2. Integrated the Import/Export page into the application through TopBar navigation and a protected route.
3. Implemented JSON export for project data and related records, including sections, tasks, tags, tag assignments and dependencies.
4. Implemented CSV export for project task data, including readable references to related records.
5. Defined and implemented JSON import validation for the file structure, required fields and supported values.
6. Implemented CSV import validation for headers, rows, required fields and supported values.
7. Implemented relationship and duplicate validation for project, section, assignee, tag and dependency references, including checks for invalid or duplicate records.
8. Implemented atomic database import operations using Supabase PostgreSQL functions. JSON imports preserve related records and their relationships, while CSV imports add tasks and their tag assignments and dependencies to existing project data.
9. Implemented import success and error feedback, loading states and application state refresh after successful imports.
10. Tested successful JSON and CSV imports using sample data and verified that imported records were saved correctly.
11. Tested invalid JSON and CSV files and verified that unsupported values and invalid records were rejected with appropriate error messages.
12. Tested duplicate imports and verified that existing records were not duplicated or partially modified.
13. Tested database transaction rollback by triggering an import failure and verifying that no partially imported records remained.
14. Verified that successful imports refreshed the shared application state and displayed the imported record counts.
15. Tested JSON and CSV exports and confirmed that the downloaded files were generated and could be opened.
16. Verified code quality and production readiness through TypeScript checks, formatting checks and a successful production build.

**Outcome:** Successfully implemented and verified the Import and Export feature, supporting JSON and CSV formats. The feature validates imported data and its relationships before modifying the database, rejects invalid or duplicate records, and uses atomic database operations to prevent partial imports when an operation fails. Successful imports provide clear feedback and refresh the application's shared state. Both export formats were also tested successfully.

### Step 22: Implement Notifications

1. Implement in-app notifications for deadlines, assignments and relevant task changes.
2. Define notification triggers for the supported events.
3. Prevent unnecessary duplicate notifications.
4. Provide suitable notification states and user feedback.
5. Allow users to view and manage their notifications.

**Completion criteria:** Relevant notifications are generated, displayed, and managed correctly without unnecessary duplicates.

**Implementation and Verification:**

1. Implemented a dedicated in-app notification system with a notification bell, unread badge and notification dropdown panel.
2. Integrated the notification interface into the application's TopBar and connected it to the notification state hook.
3. Implemented notification generation for task assignments, reassignment, status changes and due-date changes using Supabase database triggers.
4. Implemented notification recipient and actor identification to ensure that notifications reach the intended users without notifying users about their own actions.
5. Implemented duplicate prevention for task event notifications using a 30-second duplicate-check window.
6. Implemented a PostgreSQL function named `process_task_deadline_notifications()` to generate 7-day, 3-day and 1-day deadline reminders, as well as overdue notifications.
7. Configured Supabase Cron to execute deadline notification processing automatically every 15 minutes, with duplicate prevention and an advisory transaction lock.
8. Implemented deadline notification eligibility checks to exclude completed, unassigned, archived and deleted tasks.
9. Implemented notification retrieval and management operations, including marking individual notifications as read, marking all notifications as read, dismissing individual notifications and clearing all notifications.
10. Implemented unread notification count management and verified that the count updates correctly after individual and bulk notification actions.
11. Implemented notification filtering to allow users to display unread notifications separately from all notifications.
12. Implemented suitable notification interface states and feedback, including loading, empty and error states, dropdown dismissal when clicking outside, and light and dark theme support.
13. Reviewed Supabase Row Level Security (RLS) policies to verify that authenticated users can only view and update their own notifications.
14. Tested assignment, reassignment and relevant task changes to verify that notifications were generated for the intended users.
15. Tested notification persistence after refreshing the application, duplicate prevention, deadline reminders, overdue notifications and exclusion of ineligible tasks.
16. Tested individual and bulk notification management, unread counts, unread filtering, dropdown dismissal, empty states and light and dark themes.
17. Created and executed 10 automated `NotificationPanel` component tests using Vitest and React Testing Library, covering notification rendering, filtering, empty, loading and error states, and management callbacks.
18. Verified code quality through Prettier formatting checks on the eight notification-related files, ESLint checks with no errors or warnings, and a successful production build.

**Outcome:** Successfully implemented and verified the Notifications feature. The system generates in-app notifications for task assignments, reassignment, status changes and due-date changes. Automated deadline processing generates upcoming deadline reminders and overdue notifications, with duplicate prevention to avoid unnecessary notifications. Users can view and manage their notifications through the notification panel, including marking individual or all notifications as read, dismissing individual notifications and clearing all notifications. The interface also supports unread filtering, accurate unread counts, loading, empty and error states, dropdown dismissal and light and dark themes. Supabase RLS policies were inspected to verify user-specific notification access restrictions. All 10 automated component tests passed, ESLint completed without errors or warnings, notification-related formatting checks passed, and the production build completed successfully. The production build displayed a bundle-size warning, but this did not prevent a successful build.

### Step 23: Implement Audit History

1. Record important changes with the relevant user, action, timestamp, and affected record.
2. Provide a way to inspect task activity and audit history.
3. Allow users to identify who changed what and when.
4. Ensure audit records are stored and retrieved correctly.
   **Completion criteria:** Important changes can be traced, and users can inspect who performed each action, what was changed, and when it happened.

**Implementation and Verification:**

1. Implemented a dedicated Audit History page to display recorded changes made within the application.
2. Integrated Audit History into the application's navigation so users can access historical activity.
3. Implemented audit logging for important operations involving tasks, projects, tags, teams, imports and exports.
4. Implemented audit records containing the relevant user, action, affected entity, record ID, timestamp and change details.
5. Implemented readable audit descriptions to make recorded activities easier to understand.
6. Implemented before-and-after change descriptions for relevant task, project, tag and team updates.
7. Implemented user identification in audit descriptions to display readable user names instead of UUIDs for task assignee changes.
8. Implemented team creation and deletion audit descriptions showing the team name and member count, excluding the team creator.
9. Implemented team update descriptions to display readable Name and Description changes.
10. Implemented bulk member addition and removal audit descriptions to display multiple member names together in a single audit entry.
11. Implemented filters for users, actions and entity types, including Tasks, Projects, Tags, Teams, Imports and Exports.
12. Implemented search functionality to search through audit record information and descriptions.
13. Implemented a Clear option to reset the selected filters and search text.
14. Implemented Malaysia-local date and time formatting using a 24-hour clock for audit timestamps.
15. Implemented pagination to display audit records in manageable groups of 10 records per page.
16. Implemented pagination controls for navigating between pages and entering a page number directly.
17. Implemented pagination validation to handle empty, invalid, zero and out-of-range page numbers.
18. Implemented automatic pagination reset when filters or search text change.
19. Tested audit history descriptions for task assignee changes, team creation, team updates, bulk member additions, bulk member removals and team deletion.
20. Tested pagination navigation, direct page-number entry, Enter key handling, empty input, invalid page numbers and page-number limits.
21. Tested that changing filters or search text returns the results to the first page.
22. Verified that the relevant audit descriptions display readable names and change information instead of relying on UUIDs.

**Outcome:** Successfully implemented and verified the Audit History feature. Users can inspect recorded application activities and identify who performed an action, what record was affected, what changed and when the activity occurred. The page supports user, action and entity filters, searching, clearing filters and pagination. Audit descriptions were improved to display readable information for task assignee changes and team-related activities, including team creation, updates, bulk membership changes and deletion. Pagination and the relevant audit descriptions were tested successfully.

## 11. Additional Feature

### Step 24: Implement Teams Management

1. Create and manage teams within the application.
2. Allow users to create new teams and view existing teams.
3. Allow existing users to be added to and removed from teams.
4. Display team information and its associated members.
5. Ensure team and membership data are stored and retrieved correctly.
6. Handle team creation, membership changes, and deletion appropriately.
   **Completion criteria:** Users can create and manage teams, add or remove existing users as team members, and view team information and membership details. Team data is stored and retrieved correctly.

**Implementation and Verification:**

1. Implemented a dedicated Teams Management page to manage teams and view registered users.
2. Implemented team creation with team information such as name and description.
3. Implemented team editing to update existing team information.
4. Implemented a team listing interface to display existing teams.
5. Implemented team membership management to add existing application users to teams.
6. Implemented individual member removal without deleting the user's application account.
7. Implemented bulk member addition and removal when creating or editing a team.
8. Implemented team member retrieval to display the members associated with each team.
9. Implemented team deletion using the application's soft-deletion functionality.
10. Implemented a confirmation dialog before deleting a team.
11. Ensured that deleting a team does not delete its members' user accounts or their assigned tasks.
12. Implemented a Team Overview dialog to display the selected team's name, description and member count.
13. Implemented overall team workload statistics, including total tasks, completed tasks, incomplete tasks and overdue tasks.
14. Implemented an overall task completion percentage and progress bar for each team.
15. Implemented individual member workload information, including assigned tasks, completed tasks, overdue tasks and completion percentages.
16. Implemented a View Tasks action to navigate to the task list filtered by the selected team member.
17. Implemented consistent team indicator colours and member avatar colours.
18. Implemented loading and error feedback for team information and membership operations.
19. Implemented dialog dismissal through the Escape key for Create/Edit Team, Delete Confirmation and Team Overview dialogs.
20. Updated dialog behaviour to prevent dialogs from closing when users click outside their content.
21. Tested the Escape key to verify that all three dialogs close correctly.
22. Tested clicking outside the Create/Edit Team, Delete Confirmation and Team Overview dialogs to verify that they remain open.
23. Tested the available Close and Cancel buttons to verify that users can still close the relevant dialogs.
24. Verified that team-related audit records are generated for team creation, updates, member additions, member removals and deletion.

**Outcome:** Successfully implemented and verified the Teams Management feature. Users can create, view, edit and delete teams, as well as add and remove existing application users as team members. The Team Overview displays team information, membership details and overall workload statistics, together with individual member task progress. Team deletion uses soft deletion and does not delete members' accounts or assigned tasks. Dialog behaviour was tested to ensure that clicking outside does not close dialogs, while the Escape key and relevant Close/Cancel buttons continue to work correctly. Team-related activities are also recorded in Audit History.

## 12. Performance Optimization

1. Optimize application performance when handling large numbers of tasks.
2. Review task filtering, sorting, grouping and rendering to reduce unnecessary processing.
3. Optimize Dashboard calculations and data processing to avoid repeated computations.
4. Improve Timeline View task and dependency lookups to reduce unnecessary searches.
5. Review Supabase queries and pagination to improve data retrieval efficiency.
6. Review database indexes and introduce additional indexes where justified by query patterns.
7. Optimize React component rendering and state updates to prevent unnecessary re-renders.
8. Review shared application contexts and reduce unnecessary component updates.
9. Optimize Calendar event processing and date calculations.
10. Preserve existing application functionality and data consistency while applying performance improvements.

**Completion criteria:** The application handles task collections and related data efficiently, avoids unnecessary calculations, database requests and component re-renders, and maintains existing functionality across its views. Performance bottlenecks are reviewed and justified optimizations are implemented. The production build completes successfully.

**Implementation and Verification:**

1. Reviewed List View filtering, sorting, grouping and task rendering to identify potential performance bottlenecks.
2. Optimized List View data processing and rendering to support larger task lists efficiently.
3. Consolidated Dashboard statistics into a memoized calculation to avoid unnecessary repeated processing.
4. Optimized Dashboard deadline calculations by reusing calculated date values.
5. Memoized Dashboard chart data and optimized chart component rendering using `React.memo`.
6. Optimized Timeline View task lookups by using Maps to avoid repeated searches through task collections.
7. Reused precomputed task conflict information during Timeline View processing.
8. Optimized timeline conflict checking by indexing tasks and dependencies for more efficient lookups.
9. Optimized workload calculations by parsing task timestamps once per task.
10. Reviewed task dependency validation and optimized dependency traversal and task resolution using Maps.
11. Reviewed Supabase query efficiency and pagination to reduce unnecessary data retrieval.
12. Optimized task dependency operations to reuse existing dependency records instead of repeatedly retrieving all dependency records from Supabase.
13. Updated TaskDialog and TimelineView to share dependency state and avoid unnecessary dependency refetching.
14. Reviewed existing database indexes and query execution performance to determine whether additional indexes were necessary.
15. Evaluated the proposed database indexes and determined that additional indexes were not justified by the current query patterns and execution results.
16. Refactored application state into focused contexts for tasks, projects, dependencies, people, profiles and application status.
17. Memoized context values to reduce unnecessary component updates caused by context changes.
18. Migrated application components to use the relevant focused context hooks.
19. Optimized Kanban task rendering using `React.memo` to reduce unnecessary TaskCard re-renders.
20. Simplified TaskCard props to use stable primitive values where appropriate, improving memoization effectiveness.
21. Reviewed KanbanColumn, ChecklistEditor and TaskDialog for unnecessary calculations and rendering work, applying optimizations where justified.
22. Optimized TaskDialog checklist processing by calculating checklist groups and progress in a single memoized pass.
23. Optimized TaskDialog task and dependency lookups by reusing memoized Maps and filtered collections.
24. Reviewed Calendar View event processing and date calculations to avoid unnecessary repeated work.
25. Reused the existing task reference in the Calendar View error handler instead of performing another task lookup.
26. Moved the FullCalendar plugin configuration outside the component to keep the configuration stable between renders.
27. Reviewed CalendarTaskEvents and CalendarPage and determined that additional memoization was unnecessary because they do not perform significant processing.
28. Reviewed the Calendar View event rendering callback and determined that additional callback memoization was not necessary for the current implementation.
29. Verified the optimized application through relevant feature checks, including Dashboard calculations, Timeline dependency handling, Kanban task interactions, TaskDialog checklist and dependency operations, and Calendar event interactions.
30. Ran the production build to verify TypeScript compilation and application build compatibility after the optimizations.

**Outcome:**
Successfully completed the performance optimization review and implemented justified improvements across List View, Dashboard, Timeline View, Supabase operations, React rendering and Calendar View. Reduced unnecessary calculations, repeated data lookups, dependency retrievals and component updates through memoization, efficient data structures and focused application contexts. Reviewed database indexing and component-level optimization opportunities, applying changes only where they were justified by the existing implementation and query patterns. Relevant feature interactions were verified, and the production build completed successfully.

## 13. Testing and Quality Assurance

### 13.1 Testing and Code-Quality Foundation

The initial testing and code-quality environment has been established.

**Code Quality**

- TypeScript strict type checking through the production build.
- ESLint configured with TypeScript, React Hooks and React Refresh rules.
- Prettier configured for consistent formatting.
- Formatting and lint checks verified successfully.

**Automated Testing**

- Vitest configured as the test runner.
- jsdom configured as the browser testing environment.
- React Testing Library configured for component testing.
- jest-dom configured for DOM assertions.
- user-event installed for simulating user interactions.

**Initial Test Verification**

- Created a basic test to verify the testing environment.
- Implemented five component tests for Toast.
- Verified notification rendering, accessibility role, close action, conditional action button rendering and undo action.
- All six tests passed.

**Verification Commands**

- `npm run build`
- `npm run lint`
- `npm run format:check`
- `npm run test:run`

**Outcome:** The initial testing and code-quality foundation is configured and verified. Further automated tests will be added progressively during feature development.

### Step 25: Implement Automated Tests

Write tests throughout development instead of postponing all testing until the end.

1. Use unit tests for task validation, date calculations, completion percentages, and dependency rules.
2. Use component tests for forms, task lists, dialogs, filters, and other important interactions.
3. Use integration tests for database operations, persistence, and error handling.
4. Use end-to-end tests for important user workflows across the application.
5. Test invalid submissions, failed requests, and unavailable network connections.
6. Verify that changes in one view are reflected in other relevant views.
7. Test refreshing the application without losing persisted data.
8. Test invalid imports and conflicting changes where applicable.
9. Run TypeScript checks, linting, automated tests, and production builds regularly.
   **Completion criteria:** Core functionality and important edge cases pass automated tests, TypeScript checks, and production builds.

## 14. Additional Improvement - Settings Page

### Step 26: Implement Settings Page and User Preferences

1. Create a dedicated Settings page with a structured layout and navigation.
2. Implement Profile Settings to allow users to manage their display name and profile picture avatar colour.
3. Allow users to change their registered email address.
4. Allow users to change their account password.
5. Implement account deletion with an appropriate confirmation process.
6. Provide appearance settings that allow users to switch between Dark Mode and Light Mode.
7. Implement a startup-view preference that allows users to select their preferred default page after logging in.
8. Provide the following startup-view options: Dashboard, List, Board, Calendar, Timeline, Projects, Team, and Audit History.
9. Implement a Reset to Default option that restores the startup view to Dashboard.
10. Persist user preferences and profile settings so that the selected configurations remain applied after refreshing the application or logging in again.
11. Provide appropriate loading indicators, success messages, error feedback, and confirmation prompts when users update their settings.
12. Ensure the Settings page is responsive and integrates consistently with the application's existing layout and navigation.
13. Verify profile updates, theme preferences, startup-view selection, reset functionality, account updates, and account deletion.
    **Completion criteria:** Users can manage their profile information, update their email address and password, switch between Dark Mode and Light Mode, configure their preferred startup view, reset their preferences to the default settings, and delete their accounts. Settings and preferences are properly persisted and applied throughout the application.

### Step 27: Enhance Profile Settings with Profile Picture Management

1. Allow users to select and upload a profile picture.
2. Display a preview of the selected picture before uploading.
3. Validate the image file type and size.
4. Allow users to replace or remove their existing profile picture.
5. Provide image cropping, repositioning, and zoom controls.
6. Allow users to edit the crop of an already-uploaded profile picture.
7. Display profile pictures throughout the application, including the top bar, Board, Team, and Audit History pages, as well as the activity history section in the Edit Task form.
8. Display user initials and assigned avatar colours when no profile picture is available.
9. Store profile pictures securely using Supabase Storage and manage signed URL expiry and refresh.
10. Verify profile picture upload, replacement, removal, persistence, access permissions, and display across the application.
    **Completion criteria:** Users can upload, preview, crop, edit, replace, and remove their profile pictures. Profile pictures are securely stored and displayed consistently throughout the application, with appropriate initials and avatar-colour fallbacks when no picture is available.

## 14. Final Verification and Documentation

### Step 28: Prepare the Application for Evaluation

1. Review all functional and technical requirements against the implemented features.
2. Verify database initialization, migrations, sample data and environment configuration.
3. Confirm that sensitive credentials are not exposed.
4. Verify database access policies and authentication behavior where applicable.
5. Test the main workflows from a fresh application session.
6. Resolve important bugs and verify the final production build.
7. Document installation, environment variables, database setup, seed data, testing commands and application startup instructions.
8. Document important architecture decisions and explain the purpose of selected libraries.
   **Completion criteria:** The application can be set up and evaluated using the documented instructions and the implemented features have been verified.

## 15. Independent, AI-Assisted Development Workflow

For each implementation task, follow this workflow:

1. Review the requirement and identify the expected behavior.
2. Break the task into smaller implementation steps.
3. Identify the relevant files, components, data models and business rules.
4. Attempt the implementation independently before requesting extensive AI-generated code.
5. Use AI for targeted explanations, small examples, debugging, code review or alternative approaches when needed.
6. Review the generated suggestions and understand the code before integrating it.
7. Test successful operations, invalid inputs errors and relevant edge cases.
8. Refactor duplicated logic and update documentation when necessary.
9. Record the task's completion status and proceed to the next item only when its acceptance criteria are met.

New technologies, including Supabase and database relationships, should be learned as they become necessary for implementation. Additional React hooks, libraries and validation tools should be introduced when a specific requirement justifies their use.

The objective is to build a reliable application while developing the ability to understand, implement, debug and maintain the code independently.

## 16. Implementation Priority

### Development Approach (Using the SDLC Method)

Development should follow the order below, following the Software Development Life Cycle (SDLC) methodology:

**First:** Conduct a literature review, system analysis and design by identifying and analyzing the application requirements to establish an implementation plan. Define the data model by planning and designing the database using an Entity Relationship Diagram (ERD), and establish the application architecture with explanations. Also, design the core screens and navigation flow.

**Second:** Set up the project by preparing the UI design and initial frontend and backend structure, integrating Supabase with the application and implementing the core task operations.

**Third:** Implement the authentication features, including Login, Registration, Forgot Password and Reset Password.

**Fourth:** Implement task validation and the core task management features, including projects, sections, tags, assignments, subtasks, comments and deadline handling.

**Fifth:** Implement advanced task management operations, including dependencies, recurring tasks, bulk operations, global search, filters and saved views.

**Sixth:** Develop the main application views, including List View, Dashboard, Kanban Board, Calendar and Timeline/Gantt View.

**Seventh:** Implement the selected advanced requirements, followed by teams and settings page, responsive design, accessibility improvements, performance optimization and interface refinements.

**Finally:** Conduct comprehensive automated testing, security verification, and final production builds, followed by completing the required documentation.

Each stage should be implemented and verified incrementally to ensure that the application remains stable throughout development. Advanced features should be built on top of reliable core functionality rather than being implemented all at once.
