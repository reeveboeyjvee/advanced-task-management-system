# ADVANCED TASK MANAGEMENT SYSTEM - BUSINESS RULES

# 1. TASK MANAGEMENT RULES

### BR-TASK-001 — Task Creation
A user must be able to create a task.

### BR-TASK-002 — Task Editing
A user must be able to edit an existing task.

### BR-TASK-003 — Task Duplication
A user must be able to duplicate an existing task.

### BR-TASK-004 — Task Archiving
A user must be able to archive a task without necessarily deleting its historical record.

### BR-TASK-005 — Task Deletion
A user must be able to delete a task.

### BR-TASK-006 — Required Task Information
A task can contain:
- Title
- Description
- Priority
- Status
- Start date
- Due date

### BR-TASK-007 — Task Organization
A task can belong to:
- A project
- A section
- One or more tags

### BR-TASK-008 — Task Status
The system must support task statuses including:
- Backlog
- To Do
- In Progress
- In Review
- Done

### BR-TASK-009 — Task Priority
The system must support priority levels including:
- Low
- Medium
- High
- Urgent

### BR-TASK-010 — Task Assignment
A task can be assigned to a user or team member.

### BR-TASK-011 — Subtasks
A task can contain subtasks.

### BR-TASK-012 — Nested Checklists
The system must support nested checklist items.

### BR-TASK-013 — Completion Percentage
The system must track task completion percentage.

### BR-TASK-014 — Comments
Users must be able to add comments to tasks.

### BR-TASK-015 — Activity History
The system must maintain activity history for tasks.

### BR-TASK-016 — Recurring Tasks
The system must support recurring tasks.

Supported recurring schedules include:
- Daily
- Weekly
- Monthly

### BR-TASK-017 — Overdue Tasks
The system must identify tasks whose deadlines have passed.

### BR-TASK-018 — Approaching Deadlines
The system must identify tasks that are approaching their deadlines.

### BR-TASK-019 — Bulk Operations
Users must be able to select multiple tasks and perform supported updates on them.

### BR-TASK-020 — Destructive Operations
Destructive operations must have an undo mechanism or a confirmation safeguard.

---

# 2. TASK DEPENDENCY RULES

### BR-DEP-001 — Task Dependency
One task must be able to depend on another task.

### BR-DEP-002 — Dependency Completion
A task must not be marked as ready or completed when its dependencies are unresolved, where this rule is applicable.

### BR-DEP-003 — Dependency Visibility
Dependency relationships must be clearly displayed to users.

### BR-DEP-004 — Circular Dependency Prevention
The system must detect circular dependencies.

### BR-DEP-005 — Invalid Dependency Chains
The system must prevent invalid dependency chains.

### BR-DEP-006 — Dependency Schedule Conflict
The system must warn the user when a task's schedule conflicts with its dependencies.

### BR-DEP-007 — Task Rescheduling
Users must be able to reschedule tasks.

### BR-DEP-008 — Related Date Updates
When a task is rescheduled, relevant dates must be updated appropriately.

### BR-DEP-009 — Dependency Deletion Edge Case
The system must define appropriate behavior when a task is deleted while other tasks depend on it.

### BR-DEP-010 — Consistent Date Calculations
Date and time calculations must be handled consistently throughout the application.

---

# 3. LIST VIEW RULES

### BR-LIST-001 — Sorting
Tasks must be sortable by supported columns.

### BR-LIST-002 — Filtering
Tasks must be filterable by:
- Project
- Status
- Priority
- Assignee
- Tag
- Date

### BR-LIST-003 — Task Search
Users must be able to search tasks by:
- Task title
- Task description

### BR-LIST-004 — Grouping
Tasks must be groupable by:
- Status
- Priority
- Project
- Assignee

### BR-LIST-005 — Large Task Lists
The system must support large task lists through pagination or efficient rendering.

---

# 4. KANBAN BOARD RULES

### BR-KANBAN-001 — Status Columns
Tasks must be displayed in status-based columns.

### BR-KANBAN-002 — Status Movement
Users must be able to move tasks between status columns using drag and drop.

### BR-KANBAN-003 — Immediate Synchronization
A task status change made in Kanban must immediately be reflected in other relevant views.

### BR-KANBAN-004 — Invalid Status Transitions
The system must appropriately handle invalid status transitions.

### BR-KANBAN-005 — Dependency Restrictions
Kanban must appropriately handle attempts to move a task when its dependencies are unresolved.

---

# 5. CALENDAR RULES

### BR-CAL-001 — Due-Date Display
Tasks must be displayed according to their due dates.

### BR-CAL-002 — Calendar Navigation
Users must be able to navigate between months and weeks.

### BR-CAL-003 — Overdue Visibility
Overdue tasks must be identifiable in the calendar.

### BR-CAL-004 — Upcoming Deadline Visibility
Upcoming deadlines must be identifiable in the calendar.

### BR-CAL-005 — Task Opening
Users must be able to open tasks from the calendar.

### BR-CAL-006 — Date Modification
Users must be able to change a task's dates from the calendar.

---

# 6. DASHBOARD RULES

### BR-DASH-001 — Completion Statistics
The dashboard must display task completion statistics.

### BR-DASH-002 — Overdue Tasks
The dashboard must show overdue tasks.

### BR-DASH-003 — Upcoming Tasks
The dashboard must show upcoming tasks.

### BR-DASH-004 — Status Distribution
The dashboard must show task distribution by status.

### BR-DASH-005 — Priority Distribution
The dashboard must show task distribution by priority.

### BR-DASH-006 — Progress Indicators
The dashboard must provide meaningful progress indicators and visual summaries.

---

# 7. TIMELINE / GANTT RULES

### BR-TIME-001 — Task Duration
The Timeline/Gantt view must visualize task durations.

### BR-TIME-002 — Dependencies
The Timeline/Gantt view must visualize task dependencies.

### BR-TIME-003 — Overlapping Schedules
The Timeline/Gantt view must show overlapping schedules.

### BR-TIME-004 — Schedule Conflicts
Users must be able to identify scheduling conflicts.

### BR-TIME-005 — Timeline Navigation
Users must be able to navigate the timeline reasonably.

### BR-TIME-006 — Timeline Rescheduling
The Timeline/Gantt view must support reasonable rescheduling interactions.

---

# 8. CROSS-VIEW DATA RULES

### BR-VIEW-001 — Shared Data
All application views must use the same underlying task data.

### BR-VIEW-002 — Cross-View Consistency
Updating a task in one view must be reflected in every other relevant view.

### BR-VIEW-003 — No Independent Duplicate Data
Views must not behave as separate copies of task data that become inconsistent with each other.

---

# 9. PROJECT MANAGEMENT RULES

### BR-PROJ-001 — Multiple Projects
The system must support multiple projects.

### BR-PROJ-002 — Project Management
Users must be able to create and manage projects.

### BR-PROJ-003 — Project Information
A project can have:
- Description
- Color
- Dates

### BR-PROJ-004 — Project Sections
Tasks must be organizable into sections within a project.

### BR-PROJ-005 — Tags
Users must be able to create and manage tags.

### BR-PROJ-006 — Cross-Project Filtering
Users must be able to filter tasks across projects.

### BR-PROJ-007 — Project Progress
The system must display project-level progress.

### BR-PROJ-008 — Project Archiving
Completed projects must be archivable without losing historical data.

### BR-PROJ-009 — Project Switching
Switching between projects must not unnecessarily lose relevant interface state.

---

# 10. SEARCH, FILTERS AND SAVED VIEW RULES

### BR-FILTER-001 — Global Search
The system must provide global task search.

### BR-FILTER-002 — Multiple Filters
Users must be able to combine multiple filters.

### BR-FILTER-003 — Sorting
Users must be able to sort filtered/search results.

### BR-FILTER-004 — Grouping
Users must be able to group filtered/search results.

### BR-FILTER-005 — Saved Views
Users must be able to save a custom view containing their chosen:
- Filters
- Sorting
- Layout

### BR-FILTER-006 — Rename Saved View
Users must be able to rename saved views.

### BR-FILTER-007 — Edit Saved View
Users must be able to edit saved views.

### BR-FILTER-008 — Delete Saved View
Users must be able to delete saved views.

### BR-FILTER-009 — Preserve View State
Relevant view state must be preserved when navigating away and returning.

### BR-FILTER-010 — Empty Search Results
The system must handle searches that return no results gracefully.

### BR-FILTER-011 — Invalid Filter Combinations
The system must handle invalid filter combinations gracefully.

### BR-FILTER-012 — Saved View Example
A saved view can represent a specific condition such as:
"Urgent Tasks This Week"

The saved view should display urgent tasks due within the current week.

---

# 11. USER EXPERIENCE RULES

### BR-UX-001 — Responsive Interface
The application must work across:
- Desktop
- Tablet
- Mobile

### BR-UX-002 — Consistent Design
The application must use a consistent design system and reusable components.

### BR-UX-003 — Theme Support
The application must support:
- Light theme
- Dark theme

### BR-UX-004 — Loading State
The application must provide appropriate loading states.

### BR-UX-005 — Error State
The application must provide appropriate error states.

### BR-UX-006 — Empty State
The application must provide appropriate empty states.

### BR-UX-007 — Success State
The application must provide appropriate success feedback.

### BR-UX-008 — Form Validation
Forms must validate user input.

### BR-UX-009 — Validation Messages
Validation errors must provide useful error messages.

### BR-UX-010 — Keyboard Accessibility
Important interactions must be keyboard accessible.

### BR-UX-011 — Keyboard Shortcuts
Appropriate keyboard shortcuts should be supported.

### BR-UX-012 — User Feedback
The system must provide consistent feedback through toast notifications or another suitable mechanism.

### BR-UX-013 — Interface Controls
Dialogs, dropdowns and menus must behave correctly.

### BR-UX-014 — Long Titles
The interface must handle long task titles appropriately.

### BR-UX-015 — Large Lists
The interface must handle large task lists appropriately.

### BR-UX-016 — Missing Data
The interface must handle missing data appropriately.

### BR-UX-017 — Accessibility
The interface should provide:
- Clear visual hierarchy
- Consistent spacing
- Accessible labels
- Focus states
- Semantic HTML

### BR-UX-018 — No Browser Alerts
Ordinary application interactions must not rely on browser alerts.

### BR-UX-019 — Working Controls
Every visible control must have a working purpose.

---

# 12. DATA AND PERSISTENCE RULES

### BR-DATA-001 — Persistent Data
Application data must persist beyond a single browser session.

### BR-DATA-002 — Persistent Users
Users must be persisted.

### BR-DATA-003 — Persistent Projects
Projects must be persisted.

### BR-DATA-004 — Persistent Tasks
Tasks must be persisted.

### BR-DATA-005 — Persistent Subtasks
Subtasks must be persisted.

### BR-DATA-006 — Persistent Comments
Comments must be persisted.

### BR-DATA-007 — Persistent Tags
Tags must be persisted.

### BR-DATA-008 — Persistent Dependencies
Task dependencies must be persisted.

### BR-DATA-009 — Relevant Settings
Relevant application settings must be persisted.

### BR-DATA-010 — Data Relationships
The system must define clear relationships between data entities.

### BR-DATA-011 — Data Validation
The system must validate data appropriately.

### BR-DATA-012 — Invalid Requests
Invalid requests must be handled appropriately.

### BR-DATA-013 — API Failure
API failures must be handled appropriately.

### BR-DATA-014 — Data Integrity
Database constraints and indexes should be used where appropriate.

### BR-DATA-015 — Seed Data
The application must provide seed data so it can be evaluated without manually creating all data.

### BR-DATA-016 — Session Persistence
Refreshing the application must not cause persisted data to be lost.

---

# 13. FORM AND INPUT RULES

### BR-FORM-001 — Invalid Submission Prevention
The system must prevent invalid form submissions.

### BR-FORM-002 — Meaningful Validation
Validation must identify invalid input clearly to the user.

### BR-FORM-003 — Required Data
The system must not allow invalid or incomplete data where the application's business rules require the information.

---

# 14. ADVANCED FEATURE BUSINESS RULES

## 14.1 Optimistic Updates

### BR-ADV-OPT-001
The interface may update immediately before the server confirms the change.

### BR-ADV-OPT-002
If the server rejects the change, the interface must roll back the change.

---

## 14.2 Offline Support

### BR-ADV-OFF-001
Selected operations may remain available while the user is offline.

### BR-ADV-OFF-002
Offline changes must be reconciled when connectivity returns.

---

## 14.3 Undo and Redo

### BR-ADV-UNDO-001
Task edits must be reversible where supported.

### BR-ADV-UNDO-002
Undo/redo history must have sensible history boundaries.

---

## 14.4 Real-Time Synchronization

### BR-ADV-REAL-001
Changes made from another browser session must be reflected without requiring manual refresh.

---

## 14.5 Recurring Task Engine

### BR-ADV-REC-001
Recurring task instances must be generated according to the configured recurrence schedule.

### BR-ADV-REC-002
The recurring engine must not create duplicate recurring instances.

---

## 14.6 Dependency-Aware Scheduling

### BR-ADV-SCHED-001
Schedules must be recalculated when upstream dependency tasks change.

---

## 14.7 Keyboard Command Palette

### BR-ADV-CMD-001
Users must be able to search available commands.

### BR-ADV-CMD-002
Commands may perform navigation and task operations.

---

## 14.8 Advanced Filtering

### BR-ADV-FILTER-001
The system must support nested filter conditions.

### BR-ADV-FILTER-002
Nested filters must support AND/OR logic.

---

## 14.9 Performance

### BR-ADV-PERF-001
The application should support thousands of tasks without becoming unusably slow.

---

## 14.10 Import and Export

### BR-ADV-IMPORT-001
The system must be able to export project data.

### BR-ADV-IMPORT-002
The system must be able to import JSON or CSV data where implemented.

### BR-ADV-IMPORT-003
Imported data must be validated.

### BR-ADV-IMPORT-004
Invalid imported data must not corrupt existing records.

---

## 14.11 Notifications

### BR-ADV-NOTIF-001
The system may provide in-app notifications for:
- Deadlines
- Assignments
- Relevant task changes

---

## 14.12 Audit History

### BR-ADV-AUDIT-001
Important changes must be recorded.

### BR-ADV-AUDIT-002
Users must be able to inspect:
- Who made a change
- What was changed
- When it was changed

---

## 14.13 Automated Testing

### BR-ADV-TEST-001
Complex business rules must have appropriate automated test coverage.

### BR-ADV-TEST-002
Important user workflows must have appropriate automated test coverage.

---

## 14.14 Role-Based Access

### BR-ADV-RBAC-001
Project operations must be restricted according to the user's permissions.

---

# 15. TESTING BUSINESS RULES

The following scenarios must be verified:

### BR-TEST-001
Creating a task must work correctly.

### BR-TEST-002
Editing a task must work correctly.

### BR-TEST-003
Completing a task must work correctly.

### BR-TEST-004
Deleting a task must work correctly.

### BR-TEST-005
Creating subtasks must work correctly.

### BR-TEST-006
Completing subtasks must work correctly.

### BR-TEST-007
Multiple filters must work simultaneously.

### BR-TEST-008
Updating a task in one view must update the corresponding task in other views.

### BR-TEST-009
Circular dependencies must be rejected.

### BR-TEST-010
Overdue tasks must be handled correctly.

### BR-TEST-011
Date boundaries must be handled correctly.

### BR-TEST-012
Failed API requests must be handled correctly.

### BR-TEST-013
Invalid form submissions must be prevented.

### BR-TEST-014
Refreshing the application must preserve persisted data.

### BR-TEST-015
Invalid imported data must not corrupt existing records.

### BR-TEST-016
Conflicting changes must be handled if the selected features require it.

### BR-TEST-017
Unavailable network connections must be handled if the selected features require it.

### BR-TEST-018
A feature must not be considered complete merely because it works once during manual testing.

---

# 16. FINAL SYSTEM BUSINESS RULES

### BR-FINAL-001 — End-to-End Functionality
Core requirements must work end to end.

### BR-FINAL-002 — Data Persistence
Data must persist correctly across sessions.

### BR-FINAL-003 — View Consistency
Multiple views must remain consistent with the same underlying data.

### BR-FINAL-004 — Business Rules
Important business rules and edge cases must be handled.

### BR-FINAL-005 — Advanced Features
Selected advanced features must work in realistic scenarios.

### BR-FINAL-006 — Build Reliability
The application must build successfully.

### BR-FINAL-007 — Automated Testing
Automated tests must run successfully and their results must be documented.

### BR-FINAL-008 — Usability
The interface must be usable, responsive and reasonably polished.

### BR-FINAL-009 — Reproducible Setup
A fresh installation must be possible using the documented setup instructions.

### BR-FINAL-010 — Explainability
The developer must be able to explain:
- Code
- Architecture
- Trade-offs
- Known limitations

### BR-FINAL-011 — No Major Blocking Bugs
There must be no major unresolved bugs that prevent ordinary use.

### BR-FINAL-012 — Functional Controls
A visually impressive interface with nonfunctional controls does not count as a completed application.

### BR-FINAL-013 — AI-Generated Code
AI-generated code does not count as completed work unless it has been:
- Integrated
- Verified
- Understood

---

# 17. BUSINESS-RULE PRIORITY

## Highest Priority — Core Business Rules

These are the rules that form the actual task-management system:

1. Task CRUD
2. Task statuses
3. Task priorities
4. Task assignment
5. Projects and sections
6. Tags
7. Subtasks/checklists
8. Completion percentage
9. Comments/activity
10. Recurring tasks
11. Overdue/deadline handling
12. Bulk operations
13. Task dependencies
14. Circular dependency prevention
15. Dependency scheduling conflicts
16. List view
17. Kanban view
18. Calendar view
19. Dashboard
20. Timeline/Gantt
21. Cross-view synchronization
22. Search
23. Multiple filters
24. Sorting/grouping
25. Saved views
26. Persistent database data
27. Validation
28. Error handling

## Advanced Business Rules

At least four advanced feature areas must be implemented:

- Optimistic updates
- Offline support
- Undo/redo
- Real-time synchronization
- Recurring task engine
- Dependency-aware scheduling
- Keyboard command palette
- Advanced filtering
- Performance optimization
- Import/export
- Notifications
- Audit history
- Automated testing
- Role-based access

The selected advanced features must be integrated into the actual application rather than being disconnected demonstrations.

---

# 18. IMPORTANT EDGE CASES FROM THE ASSIGNMENT

The system should explicitly consider:

- A task has unresolved dependencies.
- A user attempts to complete a blocked task.
- A circular dependency is created.
- A dependency creates a schedule conflict.
- A task is rescheduled.
- A task that other tasks depend on is deleted.
- A task becomes overdue.
- A task is approaching its deadline.
- A date crosses a relevant date boundary.
- Multiple filters are combined.
- Filters produce no results.
- Invalid filter combinations are selected.
- A task is moved to an invalid status.
- A task with unresolved dependencies is moved.
- An API request fails.
- A form contains invalid data.
- The application is refreshed.
- Imported data is invalid.
- Imported data could corrupt existing records.
- Two changes conflict.
- The network becomes unavailable.
- A very large number of tasks exists.
- A task has a long title.
- Data is missing.
- A project is archived.
- A user switches projects.
- A destructive action is performed.

---

# 19. CORE BUSINESS FLOW

A realistic task workflow should therefore be able to follow this general process:

Create Project
→ Create Section
→ Create Task
→ Set Task Details
→ Assign Task
→ Set Priority
→ Set Status
→ Set Dates
→ Add Tags
→ Add Subtasks
→ Add Dependencies
→ Work on Task
→ Update Status
→ Complete Subtasks
→ Update Completion %
→ Add Comments
→ Track Activity
→ Detect Deadline/Overdue State
→ Complete Task
→ Reflect Changes Across All Views
→ Persist Data

The assignment specifically expects the system to behave as a realistic workflow rather than merely providing disconnected CRUD screens.

---

# 20. RULE OF COMPLETION

A feature is not considered complete merely because its UI exists.

A feature is considered complete when its behavior works correctly, integrates with the application's shared data, handles relevant validation and edge cases, persists where required, and can be tested and explained.

The final product is evaluated on the quality and correctness of the finished system, not simply on the number of features or lines of code.