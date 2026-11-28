# ADVANCED TASK MANAGEMENT SYSTEM — BUSINESS RULES

## TABLE OF CONTENTS

1. [Purpose](#1-purpose)
2. [User and Account Management](#2-user-and-account-management)
3. [Project and Section Management](#3-project-and-section-management)
4. [Task Management](#4-task-management)
5. [Task Dependencies and Scheduling](#5-task-dependencies-and-scheduling)
6. [Task Views and Organization](#6-task-views-and-organization)
7. [Search, Filtering and Saved Views](#7-search-filtering-and-saved-views)
8. [Team Management and Collaboration](#8-team-management-and-collaboration)
9. [Advanced Features](#9-advanced-features)
   - [Keyboard Command Palette](#91-keyboard-command-palette)
   - [Import and Export](#92-import-and-export)
   - [Notifications](#93-notifications)
   - [Audit History](#94-audit-history)
10. [Data Persistence and Security](#10-data-persistence-and-security)
11. [Technical Quality and User Experience](#11-technical-quality-and-user-experience)
12. [Implementation Status and Known Limitations](#12-implementation-status-and-known-limitations)
    - [Implemented Areas](#121-implemented-areas)
    - [Not Implemented or Not Established as Complete](#122-not-implemented-or-not-established-as-complete)
13. [Rule of Completion](#13-rule-of-completion)

## 1. PURPOSE

This document defines the business rules and expected system behaviour of the Advanced Task Management System.

It describes how users, projects, tasks, teams, dependencies, and other application features should behave based on the implemented system.

Implementation progress and testing results are maintained separately in the relevant project documentation.

---

## 2. USER AND ACCOUNT MANAGEMENT

### BR-USER-001 — Authentication

Users must be able to register, log in, and log out securely.

### BR-USER-002 — User Profile

Users must be able to manage their profile information and account preferences.

### BR-USER-003 — Profile Pictures

Users must be able to upload, crop, replace, and remove profile pictures. The system must display an appropriate fallback avatar when a picture is unavailable.

### BR-USER-004 — Theme Preferences

Users must be able to switch between light and dark themes, with their selected preference preserved.

### BR-USER-005 — User Identification

The application must display relevant user information, including names, initials, and profile pictures, in supported areas.

### BR-USER-006 — Application Settings

Users must be able to manage available application preferences through the Settings page.

### BR-USER-007 — Default View Preference

Users must be able to configure their preferred starting page using the supported application view options.

### BR-USER-008 — Theme Configuration

Users must be able to manage their application theme preference through Settings.

### BR-USER-009 — Settings Persistence

Supported user preferences must be preserved when users refresh the application or return in a later session.

---

## 3. PROJECT AND SECTION MANAGEMENT

### BR-PROJ-001 — Project Management

Users must be able to create, view, edit, archive, and restore projects.

### BR-PROJ-002 — Project Information

Projects can contain a name, description, colour, start date, and end date.

### BR-PROJ-003 — Project Sections

Users must be able to create, edit, and delete sections within a project. Each project supports a maximum of eight sections.

### BR-PROJ-004 — Task Organization

Tasks must remain associated with their correct project and section.

### BR-PROJ-005 — Section Deletion

Deleting a section must not unintentionally delete the tasks associated with it.

### BR-PROJ-006 — Project Separation

Project information and associated tasks must remain separated according to their respective project relationships.

### BR-PROJ-007 — Project Progress

The application should provide relevant project progress information based on associated tasks.

---

## 4. TASK MANAGEMENT

### BR-TASK-001 — Task Creation and Editing

Users must be able to create and update tasks containing relevant task information.

### BR-TASK-002 — Task Information

A task can contain:

- Title and description.
- Status and priority.
- Start date and due date.
- Project and section.
- Assignee.
- Tags.

### BR-TASK-003 — Task Status

The application supports the following statuses:

- Backlog
- To Do
- In Progress
- In Review
- Done

### BR-TASK-004 — Task Priority

The application supports four priority levels:

- Low
- Medium
- High
- Urgent

### BR-TASK-005 — Task Assignment

Tasks must support assignment to appropriate users within the application.

### BR-TASK-006 — Task Duplication

Users must be able to duplicate existing tasks.

### BR-TASK-007 — Task Archiving and Restoration

Users must be able to archive and restore tasks without immediately permanently deleting their records.

### BR-TASK-008 — Task Deletion

Users must be able to delete tasks. Deleting a parent task must also handle its associated descendants appropriately.

### BR-TASK-009 — Subtasks and Nested Checklist Items

Tasks must support parent-child relationships. Users can organize subtasks and nested checklist items under their respective parent tasks.

### BR-TASK-010 — Task Completion

The application must provide appropriate status and completion indicators.

### BR-TASK-011 — Task Comments

Users must be able to add and manage comments on supported tasks.

### BR-TASK-012 — Task Tags

Users must be able to organize tasks using tags.

### BR-TASK-013 — Task Activity

Relevant task changes should be recorded and made available through activity or audit history.

### BR-TASK-014 — Deadline Identification

The application must identify overdue tasks and provide visibility into approaching deadlines.

### BR-TASK-015 — Task Date Validation

The application must prevent invalid date combinations, including a due date earlier than the task start date.

---

## 5. TASK DEPENDENCIES AND SCHEDULING

### BR-DEP-001 — Task Dependencies

Users must be able to establish dependency relationships between tasks.

### BR-DEP-002 — Dependency Validation

The application must validate dependency relationships before accepting them.

### BR-DEP-003 — Circular Dependency Prevention

The application must prevent circular dependency relationships.

### BR-DEP-004 — Dependency Completion

Tasks must follow the implemented dependency restrictions when users attempt to complete or change their status.

### BR-DEP-005 — Dependency Visibility

Relevant dependency relationships must be displayed in supported task and timeline interfaces.

### BR-DEP-006 — Scheduling Conflicts

The application must identify relevant scheduling conflicts between dependent tasks.

### BR-DEP-007 — Task Rescheduling

Users must be able to modify task dates through supported scheduling interfaces.

### BR-DEP-008 — Dependency Integrity

Deleting tasks must not leave invalid dependency relationships or orphaned dependency records.

### BR-DEP-009 — Date Consistency

Task date calculations and scheduling information must remain consistent across relevant application views.

---

## 6. TASK VIEWS AND ORGANIZATION

### BR-VIEW-001 — List View

Users must be able to manage tasks in a list format with searching, filtering, sorting, and grouping.

### BR-VIEW-002 — Kanban Board

Tasks must be displayed in status-based columns.

### BR-VIEW-003 — Drag and Drop

Users must be able to move tasks between supported Kanban columns using drag and drop.

### BR-VIEW-004 — Calendar View

Users must be able to view tasks according to their relevant dates and navigate between calendar periods.

### BR-VIEW-005 — Calendar Task Management

Users must be able to access tasks and perform supported date-related actions through the calendar.

### BR-VIEW-006 — Dashboard

The dashboard must provide an overview of relevant task and project information, including:

- Task completion statistics.
- Overdue and upcoming tasks.
- Task distribution by status.
- Task distribution by priority.
- Relevant progress indicators.

### BR-VIEW-007 — Timeline/Gantt View

The Timeline/Gantt view must provide a visual representation of task durations, dependencies, and relevant scheduling information.

### BR-VIEW-008 — Shared Task Information

The List, Board, Calendar, Dashboard, and Timeline views must use the appropriate shared application data.

### BR-VIEW-009 — Cross-View Consistency

Changes made to tasks must be reflected in other relevant views through the shared application state and data.

---

## 7. SEARCH, FILTERING AND SAVED VIEWS

### BR-FILTER-001 — Global Search

Users must be able to search for relevant application information through supported search functionality.

### BR-FILTER-002 — Task Search

Users must be able to search tasks using their titles and descriptions.

### BR-FILTER-003 — Task Filtering

Users must be able to filter tasks using supported conditions, including project, status, priority, assignee, tag, and date.

### BR-FILTER-004 — Combined Filters

Users must be able to apply multiple supported filters together.

### BR-FILTER-005 — Sorting and Grouping

Users must be able to sort and group task results using supported task properties.

### BR-FILTER-006 — Saved Views

Users must be able to save customized task views with their relevant layout and filtering settings.

### BR-FILTER-007 — Saved View Management

Users must be able to rename, edit, and delete saved views.

### BR-FILTER-008 — Search and Filter Results

The application must handle empty results and invalid filter conditions appropriately.

---

## 8. TEAM MANAGEMENT AND COLLABORATION

### BR-TEAM-001 — Team Management

Authorized team creators must be able to create, view, edit, and delete teams.

### BR-TEAM-002 — Team Membership

Authorized team creators must be able to add existing application users to a team and remove existing members.

### BR-TEAM-003 — Member Management

The application must support adding and removing multiple team members through the supported membership management functionality.

### BR-TEAM-004 — Team Permissions

Team creators have the appropriate management permissions for their teams. Ordinary team members must not receive creator-only management permissions.

### BR-TEAM-005 — Member Display

The application must display relevant team member information, including available profile details and identification.

### BR-TEAM-006 — Account Integrity

Removing a user from a team must not permanently delete the user's application account.

---

## 9. ADVANCED FEATURES

### 9.1 Keyboard Command Palette

**BR-ADV-CMD-001 — Command Search**

Users must be able to search available application commands using the keyboard command palette.

**BR-ADV-CMD-002 — Command Navigation**

The command palette must provide supported navigation actions.

**BR-ADV-CMD-003 — Command Execution**

Available commands must perform their corresponding supported application actions.

### 9.2 Import and Export

**BR-ADV-IMPORT-001 — Data Export**

Users must be able to export supported application data in JSON and CSV formats.

**BR-ADV-IMPORT-002 — Data Import**

Users must be able to import supported JSON and CSV files.

**BR-ADV-IMPORT-003 — Import Validation**

Imported records must be validated before being processed.

**BR-ADV-IMPORT-004 — Data Integrity**

Invalid imported records, duplicate identifiers, and unsupported values must be handled without corrupting existing application data.

**BR-ADV-IMPORT-005 — CSV Safety**

Exported CSV data must handle potentially unsafe spreadsheet formula values appropriately.

### 9.3 Notifications

**BR-ADV-NOTIF-001 — In-App Notifications**

The application must provide notifications for supported events, including task assignments, approaching deadlines, and relevant task changes.

**BR-ADV-NOTIF-002 — Notification Information**

Notifications must provide relevant information about the associated event or action.

### 9.4 Audit History

**BR-ADV-AUDIT-001 — Change Recording**

Important changes to supported application records must be recorded.

**BR-ADV-AUDIT-002 — Audit Information**

Audit records must contain relevant information about the person responsible, the changes made, and when the changes occurred.

**BR-ADV-AUDIT-003 — Audit Display**

Users must be able to inspect relevant audit records through the available audit history interfaces.

**BR-ADV-AUDIT-004 — Change Accuracy**

Audit information must accurately represent the recorded changes, including supported task and related record operations.

---

## 10. DATA PERSISTENCE AND SECURITY

### BR-DATA-001 — Data Persistence

Successfully saved application data must remain available after refreshing the application or returning in a later session.

### BR-DATA-002 — Data Relationships

Projects, tasks, sections, subtasks, comments, tags, dependencies, and other related records must maintain their appropriate relationships.

### BR-DATA-003 — Authentication and Authorization

Users must authenticate before accessing protected application functionality.

### BR-DATA-004 — Database Access Control

Supabase Row Level Security policies must restrict access to records according to the application's ownership and membership rules.

### BR-DATA-005 — Project Permissions

Project owners and permitted project members must have access according to the implemented project permissions.

### BR-DATA-006 — Team Permissions

Team management and membership operations must follow the applicable creator permissions.

### BR-DATA-007 — Input Validation

User input must be validated before it is processed or saved.

### BR-DATA-008 — Error Handling

Database and API failures must be handled appropriately without causing unexpected application behaviour.

### BR-DATA-009 — Data Integrity

Create, update, archive, restore, and delete operations must preserve valid application data and relationships.

### BR-DATA-010 — Environment Configuration

Sensitive configuration values must be managed using environment variables and must not be committed as exposed secrets.

### BR-DATA-011 — Seed Data

The project must provide suitable sample data to support application setup, demonstration, and evaluation.

---

## 11. TECHNICAL QUALITY AND USER EXPERIENCE

### BR-QUALITY-001 — React and TypeScript

The application must use React and TypeScript with strict type checking.

### BR-QUALITY-002 — Type Safety

Appropriate types and interfaces must be used for application data and business logic.

### BR-QUALITY-003 — Code Organization

Components, hooks, utilities, and API services should have clear responsibilities.

### BR-QUALITY-004 — Reusable Logic

Reusable components and application logic should be used where appropriate.

### BR-QUALITY-005 — Performance

Obvious performance bottlenecks should be optimized, including unnecessary calculations, repeated data processing, and avoidable component re-rendering.

### BR-QUALITY-006 — Responsive Interface

The application must support desktop, tablet, and mobile screen sizes.

### BR-QUALITY-007 — Consistent Interface

The application must maintain a consistent design, layout, and interaction experience.

### BR-QUALITY-008 — Loading, Error and Empty States

The application must provide appropriate feedback when data is loading, unavailable, or cannot be retrieved.

### BR-QUALITY-009 — Operation Feedback

Successful and unsuccessful operations must provide understandable feedback through the application's interface.

### BR-QUALITY-010 — Form Validation

Invalid form submissions must be prevented and relevant validation messages must be displayed.

### BR-QUALITY-011 — Keyboard Accessibility

Important application interactions must be accessible using the keyboard.

### BR-QUALITY-012 — Modal Focus Management

Keyboard focus must remain within an open modal dialog and cycle through its available interactive controls.

### BR-QUALITY-013 — Keyboard Shortcuts

Supported keyboard shortcuts must perform their intended actions without interfering unnecessarily with normal text input.

### BR-QUALITY-014 — Interface Reliability

Visible interactive controls must perform their intended functions, and dialogs, dropdowns, menus, and other controls must behave appropriately.

### BR-QUALITY-015 — Build Reliability

The application must pass TypeScript validation and complete its production build successfully.

---

## 12. IMPLEMENTATION STATUS AND KNOWN LIMITATIONS

This section distinguishes implemented functionality from features that have not been implemented or fully verified.

### 12.1 Implemented Areas

- Authentication and user profile management.
- Profile picture management and fallback avatars.
- Light and dark theme preferences.
- Project and section management.
- Task CRUD operations, duplication, archiving, and restoration.
- Task status, priority, assignment, tags, comments, and checklists.
- Parent-task and nested checklist relationships.
- Task dependencies and circular dependency validation.
- Dependency-related scheduling and conflict handling.
- List, Kanban, Calendar, Dashboard, and Timeline/Gantt views.
- Shared task data and cross-view updates.
- Task searching, filtering, sorting, and grouping.
- Saved view management.
- Team creation and membership management with creator permissions.
- Keyboard command palette.
- JSON and CSV import/export.
- In-app notifications.
- Audit history functionality.
- Supabase persistence and Row Level Security.
- Responsive interface and keyboard accessibility.
- Performance optimization in relevant application areas.
- Automated testing and production build verification.
- Application Settings page and user preference management.
- Configurable default application view.

### 12.2 Not Implemented or Not Established as Complete

The following must not be presented as completed functionality unless they are subsequently implemented and verified:

- Automated recurring task schedules.
- Offline task management and synchronization after reconnecting.
- Guaranteed real-time synchronization between multiple users.
- Advanced user-defined AND/OR filter conditions.
- General bulk task operations.
- Full recovery from every possible network interruption or concurrent update.
- Any additional functionality not supported by the current implementation.

---

## 13. RULE OF COMPLETION

A feature is considered implemented when:

1. Its intended functionality works correctly.
2. It is integrated with the appropriate application data.
3. Relevant validation and error handling are included.
4. Data is persisted correctly where required.
5. Important workflows and relevant edge cases have been tested.
6. The implementation is understood and can be explained.

The quality of the application is determined by the correctness, reliability, integration, maintainability, and usability of its implemented functionality rather than simply the number of features provided.
