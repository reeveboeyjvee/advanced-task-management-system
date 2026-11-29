# Advanced Task Management System — Testing Report

## Table of Contents

1. [Unit Tests for Business Rules](#1-unit-tests-for-business-rules)
   - [1.1 Task Creation Validation](#11-task-creation-validation)
   - [1.2 Task Editing Validation](#12-task-editing-validation)
   - [1.3 Task Completion Rules](#13-task-completion-rules)
   - [1.4 Task Deletion Rules](#14-task-deletion-rules)
   - [1.5 Subtask Creation Rules](#15-subtask-creation-rules)
   - [1.6 Subtask Completion Rules](#16-subtask-completion-rules)
   - [1.7 Circular Dependency Prevention](#17-circular-dependency-prevention)
   - [1.8 Task Dependency Validation](#18-task-dependency-validation)
   - [1.9 Overdue Task Detection](#19-overdue-task-detection)
   - [1.10 Date Utility and Boundary Handling](#110-date-utility-and-boundary-handling)
   - [1.11 Multiple Filter Conditions (AND Logic)](#111-multiple-filter-conditions-and-logic)
   - [1.12 Task Sorting](#112-task-sorting)
   - [1.13 Filtering Before Sorting](#113-filtering-before-sorting)
   - [1.14 Invalid Filter Combinations](#114-invalid-filter-combinations)
   - [1.15 Unit Testing Summary](#115-unit-testing-summary)
2. [Component Tests — UI and Interactions](#2-component-tests--ui-and-interactions)
   - [2.1 Task Creation Form](#21-task-creation-form)
   - [2.2 Task Editing Form](#22-task-editing-form)
   - [2.3 Invalid Form Submissions](#23-invalid-form-submissions)
   - [2.4 Validation Error Messages](#24-validation-error-messages)
   - [2.5 Task Completion Interactions](#25-task-completion-interactions)
   - [2.6 Task Deletion Confirmation and Undo](#26-task-deletion-confirmation-and-undo)
   - [2.7 Subtask Creation and Completion](#27-subtask-creation-and-completion)
   - [2.8 Multiple Filters Through the UI](#28-multiple-filters-through-the-ui)
   - [2.9 Dependency Creation and Circular-Dependency Rejection](#29-dependency-creation-and-circular-dependency-rejection)
   - [2.10 Loading, Error, Success, and Empty States](#210-loading-error-success-and-empty-states)
   - [2.11 Keyboard Interactions](#211-keyboard-interactions)
   - [2.12 Component Testing Summary](#212-component-testing-summary)
3. [Integration Tests — API and Persistence](#3-integration-tests--api-and-persistence)
   - [3.1 Task Creation Through Supabase](#31-task-creation-through-supabase)
   - [3.2 Editing Existing Tasks Through Supabase](#32-editing-existing-tasks-through-supabase)
   - [3.3 Completing Tasks and Saving Status Changes](#33-completing-tasks-and-saving-status-changes)
   - [3.4 Deleting Tasks Through Supabase](#34-deleting-tasks-through-supabase)
   - [3.5 Subtask Creation and Completion Through Supabase](#35-subtask-creation-and-completion-through-supabase)
   - [3.6 Task and Project Relationships](#36-task-and-project-relationships)
   - [3.7 Dependency Relationships and Database Integrity](#37-dependency-relationships-and-database-integrity)
   - [3.8 Failed API Requests](#38-failed-api-requests)
   - [3.9 Simulated Network Connection Failure](#39-simulated-network-connection-failure)
   - [3.10 Invalid API Responses](#310-invalid-api-responses)
   - [3.11 Refreshing the Application Without Losing Persisted Data](#311-refreshing-the-application-without-losing-persisted-data)
   - [3.12 Existing Records Remain Unchanged When Invalid Imported Data Is Rejected](#312-existing-records-remain-unchanged-when-invalid-imported-data-is-rejected)
   - [3.13 Conflicting Updates](#313-conflicting-updates)
   - [3.14 Integration Testing Summary](#314-integration-testing-summary)
4. [End-to-End Tests — Complete User Workflows](#4-end-to-end-tests--complete-user-workflows)
   - [4.1 Creating a Project and Its Sections](#41-creating-a-project-and-its-sections)
   - [4.2 Creating a Task Inside a Project](#42-creating-a-task-inside-a-project)
   - [4.3 Editing an Existing Task](#43-editing-an-existing-task)
   - [4.4 Completing a Task](#44-completing-a-task)
   - [4.5 Deleting a Task](#45-deleting-a-task)
   - [4.6 Creating and Completing Subtasks and Nested Checklist Items](#46-creating-and-completing-subtasks-and-nested-checklist-items)
   - [4.7 Applying Multiple Filters Simultaneously](#47-applying-multiple-filters-simultaneously)
   - [4.8 Updating a Task in List View and Verifying the Change in Kanban View](#48-updating-a-task-in-list-view-and-verifying-the-change-in-kanban-view)
   - [4.9 Updating a Task in Kanban View and Verifying the Change in Calendar View](#49-updating-a-task-in-kanban-view-and-verifying-the-change-in-calendar-view)
   - [4.10 Updating a Task in Calendar View and Verifying the Change in Other Views](#410-updating-a-task-in-calendar-view-and-verifying-the-change-in-other-views)
   - [4.11 Rejecting Circular Task Dependencies](#411-rejecting-circular-task-dependencies)
   - [4.12 Overdue Task Handling](#412-overdue-task-handling)
   - [4.13 Invalid Form Submission](#413-invalid-form-submission)
   - [4.14 Refreshing the Application and Verifying Persisted Data](#414-refreshing-the-application-and-verifying-persisted-data)
   - [4.15 Importing and Exporting Data (JSON and CSV)](#415-importing-and-exporting-data-json-and-csv)
   - [4.16 Testing Failed API Requests During Important Workflows](#416-testing-failed-api-requests-during-important-workflows)
   - [4.17 End-to-End Testing Summary](#417-end-to-end-testing-summary)
     - [4.17.1 Testing Coverage](#4171-testing-coverage)
     - [4.17.2 Overall Results](#4172-overall-results)
     - [4.17.3 Issues and Remaining Untested Scenarios](#4173-issues-and-remaining-untested-scenarios)
     - [4.17.4 Conclusion](#4174-conclusion)
5. [Regression Testing and Final Verification](#5-regression-testing-and-final-verification)
   - [5.1 Complete Automated Test Suite](#51-complete-automated-test-suite)
   - [5.2 TypeScript Validation](#52-typescript-validation)
   - [5.3 Code Formatting Verification](#53-code-formatting-verification)
   - [5.4 Production Build Verification](#54-production-build-verification)
   - [5.5 Browser Console Verification](#55-browser-console-verification)
   - [5.6 Network Request Verification](#56-network-request-verification)
   - [5.7 Final Verification Summary](#57-final-verification-summary)
   - [5.8 Final Conclusion](#58-final-conclusion)

## 1. Unit Tests for Business Rules

This section documents automated tests for the application's business rules and data-processing logic. Tests were implemented using Vitest, with React Testing Library where hook or component behaviour needed to be exercised.

### 1.1 Task Creation Validation

**What was tested:**

- Empty and whitespace-only task titles are rejected.
- Due dates earlier than start dates are rejected.
- Valid task titles are trimmed before submission.

**Test results:**

- Passed: 4
- Failed: 0

**Remaining untested:**

- API persistence and complete task-creation workflows are covered separately by integration and end-to-end testing.
- Additional combinations may still require testing.

### 1.2 Task Editing Validation

**What was tested:**

- Whitespace-only task titles are rejected.
- Due dates earlier than start dates are rejected.
- Valid edited task titles are trimmed before submission.

**Test results:**

- Passed: 3
- Failed: 0

**Remaining untested:**

- API persistence and updates across application views require integration or workflow-level verification.

### 1.3 Task Completion Rules

**What was tested:**

- Tasks can be completed when they have no dependencies.
- Tasks can be completed when all required tasks are complete.
- Completion is rejected when a required task is incomplete or missing.
- Failed API requests do not update application state.

**Test results:**

- Passed: 5
- Failed: 0

**Remaining untested:**

- Persistence and synchronisation across application views are addressed separately.
- These scenarios are not fully covered by the hook tests.

### 1.4 Task Deletion Rules

**What was tested:**

- Successful task deletion.
- Shared application-state updates after deletion.
- Handling of failed deletion requests.
- Restoration through the Undo action.

**Test results:**

- Passed: 3
- Failed: 0

**Remaining untested:**

- Live Supabase soft-deletion behaviour.
- Restoration of nested subtasks are not established by the hook tests.

### 1.5 Subtask Creation Rules

**What was tested:**

- Creating a subtask under a valid parent task.
- Rejecting missing, archived, or deleted parent tasks.
- Rejecting whitespace-only titles.
- Preventing nesting beyond the maximum supported depth.

**Test results:**

- Passed: 6
- Failed: 0

**Remaining untested:**

- Live persistence.
- Deletion of subtasks.
- Other nested-task operations requiring further integration or workflow testing.

### 1.6 Subtask Completion Rules

**What was tested:**

- Successful subtask completion.
- Handling failed API requests without updating application state.

**Test results:**

- Passed: 2
- Failed: 0

**Remaining untested:**

- Further persistence scenarios.
- Parent-task synchronisation scenarios not covered by these hook tests.

### 1.7 Circular Dependency Prevention

**What was tested:**

- Tasks with no existing dependencies.
- Valid dependency additions.
- Direct and indirect circular dependencies.
- Self-dependencies.
- Unrelated dependency chains.
- Repeated dependency paths.

**Test results:**

- Passed: 7
- Failed: 0

**Remaining untested:**

- No additional circular-dependency detection cases were identified within the scope of these unit tests.
- UI and API behaviour is documented separately.

### 1.8 Task Dependency Validation

**What was tested:**

- Self-dependencies and missing tasks.
- Dependencies involving subtasks.
- Archived or deleted tasks.
- Dependencies between tasks in different projects.
- Duplicate dependencies in shared application state and database lookup results.

**Test results:**

- Passed: 8
- Failed: 0

**Remaining untested:**

- Live database persistence.
- Database constraints and database-level behaviour.

### 1.9 Overdue Task Detection

**What was tested:**

- Tasks with past due dates are identified as overdue.
- Tasks due today or in the future are not identified as overdue.
- Completed tasks are excluded.
- Archived tasks are excluded.
- Deleted tasks are excluded.
- Undated tasks are excluded.
- Tasks with invalid dates are excluded.

**Test results:**

- Passed: 9
- Failed: 0

**Remaining untested:**

- No additional overdue-detection cases were identified within the scope of these unit tests.
- Display and workflow behaviour in individual pages is covered separately.

### 1.10 Date Utility and Boundary Handling

**What was tested:**

- Start dates are converted to midnight Malaysia time.
- Due dates are converted to 11:59 PM Malaysia time.
- UTC timestamps are parsed and formatted using the Malaysia calendar date.
- Invalid dates are handled.
- Empty date values are handled.
- Timestamps without explicit time zones are handled.

**Test results:**

- Passed: 10
- Failed: 0

**Remaining untested:**

- Additional date-related behaviour within complete application workflows may require further testing.

### 1.11 Multiple Filter Conditions (AND Logic)

**What was tested:**

- Status and priority filters are applied together.
- Search text and project conditions are combined.
- Search text and assignee conditions are combined.
- Tag and status conditions are combined.
- Only tasks matching all selected conditions are returned.

**Test results:**

- Passed: 3
- Failed: 0

**Remaining untested:**

- Application-level filter interactions are covered separately.
- Additional combinations may still require testing.

### 1.12 Task Sorting

**What was tested:**

- Alphabetical title sorting.
- Priority ordering.
- Workflow-status ordering.
- Project name sorting.
- Assignee name sorting.
- Due-date sorting.
- Missing dates remain at the bottom when sorting in descending order.
- The original task array is not modified.

**Test results:**

- Passed: 9
- Failed: 0

**Remaining untested:**

- Interactive sorting behaviour in List View is not covered by these unit tests.

### 1.13 Filtering Before Sorting

**What was tested:**

- Filtering is applied before sorting.
- Only tasks matching the selected filters are included in the sorted results.

**Test results:**

- Passed: 1
- Failed: 0

**Remaining untested:**

- The complete List View filtering-and-sorting interaction requires component or end-to-end testing.

### 1.14 Invalid Filter Combinations

**What was tested:**

- Conflicting project and assignee conditions.
- Incompatible date presets.
- Custom date ranges where the start date is later than the end date.

**Test results:**

- Passed: 5
- Failed: 0

**Remaining untested:**

- No additional invalid-filter cases were identified within the scope of these unit tests.

### 1.15 Unit Testing Summary

**Results:**

- Checklist items completed: 14 of 14.
- Tests passed: 75.
- Tests failed: 0.
- Test files executed individually: 7.

All 14 listed business-rule testing items were completed within their defined test scope.

**Remaining untested:**

- Every application workflow has not been established as tested.
- Every UI interaction has not been established as tested.
- Every API operation has not been established as tested.
- Every database behaviour has not been established as tested.
- Every possible edge case has not been established as tested.
- These areas are addressed in the following sections where applicable.

---

## 2. Component Tests — UI and Interactions

This section records automated tests of user-interface behaviour using Vitest and React Testing Library. These tests focus on rendered components, user interactions, validation messages, and state changes.

### 2.1 Task Creation Form

**Test file:** `src/components/tasks/TaskForm.test.tsx`

**What was tested:**

- Correct default values when creating a task.
- Updating form fields when users enter or change task details.
- Submitting task details with the expected values.
- Trimming whitespace from task titles and descriptions before submission.

**Test results:**

- Passed: 3 creation-form tests.
- Failed: 0.

**Remaining untested:**

- Project selection and section filtering.
- Tag-selection interactions.
- Draft persistence and clearing.

### 2.2 Task Editing Form

**Test file:** `src/components/tasks/TaskForm.test.tsx`

**What was tested:**

- Displaying existing task data in the form.
- Updating an existing task title.
- Trimming whitespace from the updated title.
- Submitting valid edited task data.

**Test results:**

- Passed: 2 editing-specific tests.
- Failed: 0.

**Remaining untested:**

- Editing other task details and optional fields.
- Project editing interactions.
- Section editing interactions.
- Assignee editing interactions.
- Tag editing interactions.
- Cancelling task edits.

### 2.3 Invalid Form Submissions

**Test file:** `src/components/tasks/TaskForm.test.tsx`

**What was tested:**

- Empty task titles are rejected.
- Whitespace-only task titles are rejected.
- Due dates earlier than start dates are rejected.
- Validation applies to task creation.
- Validation applies to task editing.
- The submission callback is not called when validation fails.

**Test results:**

- Passed: 5 invalid-submission tests.
- Failed: 0.

**Remaining untested:**

- Additional invalid combinations involving optional task fields.
- Invalid project selections, where applicable.
- Invalid section selections, where applicable.
- Invalid assignee selections, where applicable.
- Invalid recurrence selections, where applicable.

### 2.4 Validation Error Messages

**Test file:** `src/components/tasks/TaskForm.test.tsx`

**What was tested:**

- Error messages for empty titles.
- Error messages for whitespace-only titles.
- The error message for a due date earlier than the start date.
- Validation messages for task creation.
- Validation messages for task editing.

**Test results:**

- 5 validation-message assertions were verified across the invalid-submission tests.
- These are assertions within the tests described in Section 2.3.
- They are not an additional set of five tests.

**Remaining untested:**

- Validation messages for other invalid form conditions.
- Clearing validation messages after users correct their input.
- Updating validation messages after users correct their input.

### 2.5 Task Completion Interactions

**Test file:** `src/features/board/KanbanBoard.test.tsx`

**What was tested:**

- Completing a task by moving it into the Done column.
- Preventing completion while dependency information is loading.
- Preventing completion when a prerequisite task is unfinished.
- Restoring the original task when saving the completion update fails.

**Test results:**

- Passed: 4
- Failed: 0

### 2.6 Task Deletion Confirmation and Undo

**Test file:** `src/features/list/TaskDeletion.test.tsx`

**What was tested:**

- Opening the delete confirmation menu.
- Cancelling deletion without removing the task.
- Confirming task deletion.
- Displaying the deletion success notification.
- Restoring the deleted task using Undo.
- Verifying state updates after deletion and restoration.

**Test results:**

- Passed: 3
- Failed: 0

### 2.7 Subtask Creation and Completion

**Test file:** `src/components/tasks/TaskDialog.test.tsx`

**What was tested:**

1. Creating a subtask calls `addTask` with the correct parent task ID, project ID, and section ID.
2. Empty and whitespace-only subtask titles cannot be submitted.
3. Selecting a subtask checkbox optimistically updates its completion state and calls `editTask` with the Done status.
4. The checkbox returns to its original unchecked state when saving completion fails.

**Test results:**

- Passed: 4
- Failed: 0

**Remaining untested:**

- Other subtask validation conditions.
- Broader integration with the task list.

### 2.8 Multiple Filters Through the UI

**Test file:** `src/features/list/FilterBar.test.tsx`

**What was tested:**

1. Changing status, priority, and project filters.
2. Changing assignee and tag filters.
3. Changing the due-date preset.
4. Displaying selected custom date-range values and triggering the corresponding callbacks.
5. Changing the grouping selection.
6. Clicking Clear filters and verifying the callback.
7. Disabling assignee and tag filters while their data is loading.

**Test results:**

- Passed: 7
- Failed: 0

**Remaining untested:**

- These tests verify filter controls and callback behaviour.
- They do not independently verify the resulting rendered task list.
- Filtering logic is tested separately in Section 1.

### 2.9 Dependency Creation and Circular-Dependency Rejection

**Test file:** `src/components/tasks/TaskDialog.test.tsx`

**What was tested:**

- Selecting a prerequisite task and clicking Add creates a dependency with the correct task IDs.
- A circular dependency is rejected.
- The corresponding validation error message is displayed.
- Rejected dependencies are not added to dependency state.

**Test results:**

- Passed: 2
- Failed: 0

**Remaining untested:**

- Removing an existing dependency.
- Other dependency interactions.

### 2.10 Loading, Error, Success, and Empty States

**Test file:** `src/components/tasks/TaskDialog.test.tsx`

**What was tested:**

- A dependency loading message appears while data is loading.
- Dependency controls are disabled while data is loading.
- Dependency loading errors are displayed.
- The Retry button calls the refresh function.
- An empty message appears when no checklist items exist.
- An empty message appears when no dependency relationships exist.
- The success toast after adding a dependency is covered by the dependency-creation test in Section 2.9.

**Test results:**

- Passed: 3 additional state tests.
- Failed: 0.
- The success state is covered by Section 2.9 and is not counted again.

**Remaining untested:**

- Other components and pages may have loading, error, success, or empty states that are not covered here.

### 2.11 Keyboard Interactions

**Test file:** `src/components/tasks/TaskDialog.test.tsx`

**What was tested:**

- Shift+Tab moves focus to the last control when focus is on the first control.
- Tab moves focus to the first control when focus is on the last control.
- Focus is returned inside the dialog when it is outside the dialog.
- The dialog cancel event triggers the close handler.

**Test results:**

- Passed: 4
- Failed: 0

**Remaining untested:**

- Automated keyboard interaction tests focus on TaskDialog.
- Keyboard behaviour in other components and pages is not covered by these tests.

### 2.12 Component Testing Summary

**Testing coverage:**

- Task creation and editing forms.
- Invalid submissions and validation messages.
- Task completion, deletion, and Undo interactions.
- Subtask creation and completion.
- Filter controls and grouping selection.
- Dependency creation and circular-dependency rejection.
- Loading, error, success, and empty states.
- Keyboard focus behaviour in TaskDialog.

**Results:**

- All component-test results recorded in Sections 2.1–2.11 passed.

**Remaining untested:**

- Every page is not covered by these component tests.
- Every form field is not covered by these component tests.
- Every possible UI state is not covered by these component tests.
- Every keyboard interaction is not covered by these component tests.
- The test results in this section should not be added to the 75 business-rule tests in Section 1 as though they were the same test group.
- The complete suite result is reported in Section 5.

---

## 3. Integration Tests — API and Persistence

This section records automated API tests and manual checks involving task operations, Supabase API workflows, persistence, imports, and update behaviour.

**Important test-scope note:**

- The automated API tests use a mocked Supabase client.
- They verify the application's API-layer logic and handling of mocked responses.
- They do not, by themselves, prove that the same operations succeed against a live Supabase database.

### 3.1 Task Creation Through Supabase

**What was tested:**

- Generating a unique task ID.
- Submitting task data to the Supabase `tasks` table through the API layer.
- Retrieving the newly created task.
- Recording task creation in the audit log.
- Returning the created task.

**Result:**

- The task-creation API test passed.

**Remaining untested:**

- Live database persistence.
- Behaviour against an actual Supabase database.

### 3.2 Editing Existing Tasks Through Supabase

**What was tested:**

- Retrieving the existing task before updating.
- Sending the updated title through the Supabase API layer.
- Returning the updated task record.
- Recording the task update in the audit log.

**Result:**

- The task-editing API test passed.

**Remaining untested:**

- Live database persistence.
- Concurrent-update handling.

### 3.3 Completing Tasks and Saving Status Changes

**What was tested:**

- Sending a task status update through the Supabase API layer.
- Retrieving the updated task record.
- Verifying that the returned task contains the updated status.

**Result:**

- The task status-update API test passed.

**Remaining untested:**

- Persistence against a live database.
- Status synchronisation after an application refresh.

### 3.4 Deleting Tasks Through Supabase

**What was tested:**

- Retrieving active tasks before deletion.
- Issuing the task-deletion query for the specified task ID through the Supabase API layer.
- Verifying the task ID used in the deletion query.
- Returning the deleted task record.
- Recording the deletion in the audit log.

**Result:**

- The task-deletion API test passed.

**Remaining untested:**

- Actual database changes.
- Nested-subtask deletion.
- Live database persistence were unverified by this mocked API test.

### 3.5 Subtask Creation and Completion Through Supabase

**What was tested:**

- Retrieving active tasks to validate the proposed parent task.
- Creating a subtask with the correct `parent_task_id`.
- Retrieving the newly created subtask.
- Updating an existing subtask's status to `Done`.
- Verifying that the completed subtask retains its parent-task relationship.
- Recording the subtask status change in the audit log.

**Result:**

- Subtask creation and completion API tests passed.

**Remaining untested:**

- Actual database persistence.
- Live database behaviour.

### 3.6 Task and Project Relationships

**What was tested:**

- Creating a task with the correct `project_id` and `section_id`.
- Verifying the returned project and section IDs.
- Updating an existing task's project and section assignments.
- Verifying that the `update_task_project_assignment` Supabase RPC function is called with the expected parameters.
- Verifying the updated project and section relationships.

**Result:**

- Task creation and project-reassignment API tests passed.

**Remaining untested:**

- The Supabase client and RPC function were mocked.
- Actual foreign-key constraints were not verified.
- Project-section integrity was not verified against a live database.
- Live database persistence was not verified.

### 3.7 Dependency Relationships and Database Integrity

**What was tested:**

- Rejecting self-dependencies.
- Rejecting dependencies when either task cannot be found.
- Rejecting dependencies involving subtasks.
- Rejecting dependencies involving archived tasks.
- Rejecting dependencies involving deleted tasks.
- Rejecting dependencies between tasks in different projects.
- Rejecting duplicate dependencies in shared state and database lookup results.
- Creating a valid dependency and verifying the inserted task IDs and returned record.
- Rejecting circular dependency relationships.
- Deleting an existing dependency by its ID.
- Propagating errors when retrieving task records fails.
- Propagating errors when inserting a dependency fails.

**Test results:**

- Passed: 13 dependency API tests.
- Failed: 0.

**Remaining untested:**

- Supabase queries were mocked.
- Actual database persistence was not verified.
- Foreign-key constraints were not verified against a live database.
- Unique constraints were not verified against a live database.
- RLS policies were not verified against a live database.
- Transactions were not verified against a live database.
- Concurrency behaviour was not verified against a live database.

### 3.8 Failed API Requests

**What was tested:**

- Propagating an error when inserting a new task fails.
- Propagating an error when retrieving a newly created task fails.
- Propagating an error when retrieving an existing task before editing fails.
- Propagating an error when updating an existing task fails.
- Propagating an error when retrieving active tasks before deletion fails.
- Propagating an error when the task deletion request fails.
- Verifying that audit log entries are not recorded when the tested database operations fail.

**Test results:**

- The task API test file included 15 tests at this testing stage.
- Passed: 15
- Failed: 0

**Remaining untested:**

- The Supabase client was mocked.
- Actual internet disconnections were not tested.
- Actual server outages were not tested.
- Malformed responses were not fully tested.
- Live database failures were not tested.

### 3.9 Simulated Network Connection Failure

**What was tested:**

- Simulating a network request failure during task creation.
- Verifying that the network error is propagated to the caller.
- Verifying that no audit log entry is recorded when the request fails.

**Test results:**

- The task API test file contained 16 tests at this testing stage.
- Passed: 16
- Failed: 0

**Remaining untested:**

- The mocked failure does not simulate an actual internet disconnection.
- Actual server outages were not simulated.
- Actual connection timeouts were not simulated.

### 3.10 Invalid API Responses

**What was tested:**

- Handling a `null` response when retrieving a newly created task.
- Handling a `null` response when retrieving an existing task before editing.
- Handling a `null` response after updating a task.
- Handling a `null` response after updating a task's project assignment through the Supabase RPC.
- Verifying that expected errors are thrown for the tested cases.
- Verifying that audit logs are not recorded for the tested cases.

**Test results:**

- The task API test file contained 20 tests at this testing stage.
- Passed: 20
- Failed: 0

**Remaining untested:**

- Other malformed response structures were not tested.
- The Supabase client was mocked.

### 3.11 Refreshing the Application Without Losing Persisted Data

**Test method:**

- Manual browser testing.

**What was tested:**

- Confirming that an existing saved task remained visible after refreshing the application.
- Verifying that the task data remained available after the application reloaded.

**Result:**

- Passed.

**Remaining untested:**

- This check verified the tested task after a browser refresh.
- Every data type was not covered.
- Simultaneous updates were not covered.
- Persistence after signing out and signing back in was not covered.

### 3.12 Existing Records Remain Unchanged When Invalid Imported Data Is Rejected

**Test method:**

- Manual application testing.

**What was tested:**

- Importing JSON with an unsupported export format.
- Verifying that the invalid JSON file was rejected.
- Importing CSV containing an unsupported priority value (`Critical`).
- Verifying that the invalid CSV file was rejected.
- Confirming that existing records remained unchanged after both rejected imports.

**Results:**

- JSON import: Rejected as expected.
- CSV import: Rejected as expected.
- Existing records: Remained unchanged after both attempts.

**Remaining untested:**

- This manual check did not independently inspect database contents.
- Database-level atomicity was not proven.

### 3.13 Conflicting Updates

**Test method:**

- Manual testing using two browser tabs.

**What was tested:**

1. Opening the same task in two browser tabs.
2. Updating and saving the task title in Tab 1.
3. Updating and saving the same task title in Tab 2 without refreshing Tab 2.
4. Refreshing Tab 1 to verify the final persisted title.

**Results:**

- Tab 1 update: Saved successfully.
- Tab 2 update: Saved successfully.
- Final persisted title: `Conflict Test Tab 2`.
- The later update overwrote the earlier update.

**Result:**

- Both updates were accepted.
- The latest saved value persisted.

**Known limitation:**

- The application did not appear to detect or prevent stale concurrent updates in this tested scenario.
- Conflict detection was not verified.
- Version checking was not verified.
- User notifications for conflicting updates were not verified.

### 3.14 Integration Testing Summary

**Automated API testing covered:**

- Task creation through the Supabase API layer.
- Task editing through the Supabase API layer.
- Task status updates through the Supabase API layer.
- Task deletion through the Supabase API layer.
- Subtask creation and completion.
- Parent-task relationships.
- Project assignments.
- Task dependency validation.
- Failed API requests.
- Simulated network failures.
- Handling of unexpected empty API responses.
- Audit-log behaviour for the tested failed operations.

**Manual integration checks covered:**

- Task data remaining available after a browser refresh.
- Rejection of invalid JSON imports.
- Rejection of invalid CSV imports.
- Existing visible records remaining unchanged after rejected imports.
- Conflicting task updates using two browser tabs.

**Recorded results:**

- Task API test file: 20 tests passed, 0 failed at the final recorded stage.
- Dependency API test file: 13 tests passed, 0 failed.
- Manual refresh scenario: Passed.
- Invalid JSON import: Rejected as expected.
- Invalid CSV import: Rejected as expected.
- Conflicting updates: Both updates saved, with the later update persisting.

**Remaining untested or partially verified:**

- Live database behaviour for operations tested with a mocked Supabase client.
- Actual network disconnections in automated API tests.
- Actual server outages in automated API tests.
- Other malformed API response structures.
- Database-level constraints.
- Database transactions.
- RLS behaviour against a live database.
- Concurrency handling.
- Automatic conflict detection for simultaneous updates.

**Conclusion:**

- The documented API-layer tests passed within their stated scope.
- The documented manual checks produced the results recorded above.
- These tests do not constitute complete verification of all live database behaviour.

---

## 4. End-to-End Tests — Complete User Workflows

All tests in this section were performed manually through the application's user interface. Each result applies to the specific workflow and test data described; it does not imply that every possible variation was tested.

### 4.1 Creating a Project and Its Sections

**What was tested:**

- Creating a personal project.
- Creating multiple sections within the project.
- Verifying that the project and sections appear correctly on the Projects page.

**Results:**

- Created `E2E Test Project`.
- Created `E2E Section A`.
- Created `E2E Section B`.
- Both sections appeared under the correct project.
- Result: Passed.

**Remaining untested:**

- Creating a team project and its sections.
- Editing projects within this workflow.
- Deleting projects within this workflow.
- Editing sections within this workflow.
- Deleting sections within this workflow.

### 4.2 Creating a Task Inside a Project

**What was tested:**

- Creating a task within an existing project and section.
- Verifying the task's project and section associations.

**Results:**

- Created `E2E Test Task Creation`.
- Set priority to Medium.
- Set status to To Do.
- Verified that it appeared under `E2E Test Project`.
- Verified that it appeared within `E2E Section A`.
- Result: Passed.

**Remaining untested:**

- Creating tasks in other projects and sections.
- Creating tasks in team projects within this workflow.

### 4.3 Editing an Existing Task

**What was tested:**

- Editing an existing task's title and description.
- Verifying that the updated details were displayed.
- Checking that unchanged properties remained intact.

**Results:**

- Updated `E2E Test Task Creation` to `E2E Test Task Edited`.
- Verified the updated title.
- Verified the updated description.
- Confirmed that priority remained Medium.
- Confirmed that status remained To Do.
- Result: Passed.

**Remaining untested:**

- Editing other task properties, such as priority and due date, was not covered by this specific workflow.

### 4.4 Completing a Task

**What was tested:**

- Changing a task's status to Done using the List View status dropdown.
- Verifying that the updated status was displayed.

**Results:**

- Changed `E2E Test Task Edited` from To Do to Done.
- Verified that the task displayed the Done status.
- Result: Passed.

**Remaining untested:**

- Completion through Kanban View.
- Completion through Calendar View.
- Additional completion-related behaviour.

### 4.5 Deleting a Task

**What was tested:**

- Deleting an existing task through the task list.
- Verifying that the deletion completed successfully.

**Results:**

- Deleted the test task through the task list.
- Confirmed that the deletion was successful.
- Result: Passed.

**Remaining untested:**

- Deleting tasks containing subtasks or dependencies in this workflow.
- Restoring a deleted task as part of this E2E scenario.

### 4.6 Creating and Completing Subtasks and Nested Checklist Items

**What was tested:**

- Creating a parent task.
- Creating a subtask under the parent.
- Creating a nested checklist item under the subtask.
- Completing the subtask.
- Completing the nested checklist item.

**Results:**

- Created `E2E Subtask Parent`.
- Created `E2E Subtask Child` under the parent.
- Created `E2E Nested Checklist Item` under the subtask.
- Changed the subtask status to Done.
- Completed the nested checklist item.
- Verified that the completed items displayed their completed states.
- Verified that the parent task remained present.
- Result: Passed.

**Remaining untested:**

- Completing the parent task independently of its descendants was not covered by this workflow.

### 4.7 Applying Multiple Filters Simultaneously

**What was tested:**

- Applying multiple filters in List View.
- Verifying that selected conditions work together using AND logic.

**Results:**

- Selected Status = To Do.
- Selected Priority = Medium.
- Verified that displayed tasks matched both conditions.
- Verified that tasks that did not match were excluded.
- Result: Passed.

**Remaining untested:**

- Applying three or more filters simultaneously through the UI.
- Other combinations of statuses and priorities.

### 4.8 Updating a Task in List View and Verifying the Change in Kanban View

**What was tested:**

- Editing a task in List View.
- Verifying that the updated task information appears in Kanban View.

**Results:**

- Changed the title to `E2E Subtask Parent Updated in List` in List View.
- Opened Kanban View.
- Verified that the updated title appeared.
- Result: Passed.

**Remaining untested:**

- Cross-view consistency for other properties, such as priority and due date, was not covered by this workflow.

### 4.9 Updating a Task in Kanban View and Verifying the Change in Calendar View

**What was tested:**

- Editing a task in Kanban View.
- Assigning a due date.
- Verifying the task in Calendar View.

**Results:**

- Changed the title to `E2E Subtask Parent Updated in Kanban`.
- Assigned a due date of 28 November 2026.
- Opened Calendar View.
- Verified that the task appeared on the corresponding date.
- Verified that the updated title appeared.
- Result: Passed.

**Remaining untested:**

- Cross-view consistency for other properties, such as priority and status, was not covered by this workflow.

### 4.10 Updating a Task in Calendar View and Verifying the Change in Other Views

**What was tested:**

- Editing a task in Calendar View.
- Verifying the updated task in List View.
- Verifying the updated task in Kanban View.
- Verifying the task's start and due dates in Timeline View.

**Results:**

- Changed the title to `E2E Subtask Parent Updated in Calendar` in Calendar View.
- Verified the updated title in List View.
- Verified the updated title in Kanban View.
- Set the start date to 27 November 2026.
- Kept the due date as 28 November 2026.
- Opened Timeline View.
- Verified the task appeared with the correct title and dates.
- Result: Passed.

**Remaining untested:**

- Cross-view consistency for other task properties, such as priority and status, was not covered by this workflow.

### 4.11 Rejecting Circular Task Dependencies

**What was tested:**

- Creating a valid task dependency.
- Attempting to create the reverse dependency that would form a cycle.
- Verifying that the circular relationship is rejected.

**Results:**

- Created a dependency where `E2E Dependency Task` depends on `E2E Subtask Parent Updated in Calendar`.
- Attempted to create the reverse dependency.
- The application rejected the circular dependency.
- Result: Passed.

**Remaining untested:**

- Circular-dependency prevention involving more than two tasks was not covered by this specific UI workflow.

### 4.12 Overdue Task Handling

**What was tested:**

- Assigning a past due date to an incomplete task.
- Verifying that the application identifies the task as overdue.

**Results:**

- Set `E2E Dependency Task` due date to 26 November 2026.
- Kept the task in a status other than Done.
- Verified that the overdue indicator appeared in List View.
- Result: Passed.

**Remaining untested:**

- Overdue handling in Dashboard View.
- Overdue handling in Calendar View.

### 4.13 Invalid Form Submission

**What was tested:**

- Submitting the task creation form with an empty title.
- Verifying that invalid submission is prevented.
- Creating a task without assigning it to a project.

**Results:**

- Attempted to save a task with an empty title.
- The form displayed the required-field message: `Please fill in this field.`
- Entered a valid title.
- Successfully created a task without selecting a project.
- Result: Passed.

**Remaining untested:**

- Other invalid task-field combinations were not covered by this workflow.

### 4.14 Refreshing the Application and Verifying Persisted Data

**What was tested:**

- Performing a normal browser refresh.
- Performing a hard refresh.
- Verifying that existing task data remains available.

**Results:**

- Performed a normal refresh.
- Performed a hard refresh.
- Verified that `E2E Subtask Parent Updated in Calendar` remained available after both refreshes.
- Verified that `E2E Dependency Task` remained available after both refreshes.
- Result: Passed.

**Remaining untested:**

- Persistence after signing out and signing back in was not covered by this workflow.

### 4.15 Importing and Exporting Data (JSON and CSV)

**What was tested:**

- Exporting application data to JSON and CSV.
- Using exported files for import testing.
- Importing valid JSON files.
- Importing valid CSV files.
- Rejecting JSON files containing invalid data.
- Rejecting CSV files containing invalid data.
- Checking that existing visible records remain available after rejected imports.
- Refreshing the application to check persistence of successfully imported records.

**Results:**

- Successfully exported application data to JSON.
- Successfully exported application data to CSV.
- Imported a valid JSON file containing 1 project, 1 section, and 1 task.
- Verified that the imported JSON records appeared.
- Verified that the imported JSON records remained available after refreshing.
- Imported a valid CSV file containing 1 task.
- Verified that the imported task appeared under `E2E JSON Import Test`.
- Verified that the imported CSV task remained available after refreshing.
- Imported a JSON file containing an unsupported task priority.
- The application rejected the JSON file with a validation error.
- Verified that existing projects and tasks remained available after the rejected JSON import.
- Imported a CSV file containing an unsupported task priority.
- The application rejected the CSV file with a validation error.
- Verified that existing projects and tasks remained available after the rejected CSV import.
- Result: Passed.

**Remaining untested:**

- Team import and export, because team data is not included in the implemented JSON/CSV functionality.
- Larger datasets containing multiple projects, sections, tasks, tags, and dependencies.
- Database-level atomicity of failed imports.
- Persistence after signing out and signing back in following an import.

### 4.16 Testing Failed API Requests During Important Workflows

**Test method:**

- Manual end-to-end testing using Chrome DevTools Network request blocking.

**What was tested:**

**Tasks and subtasks**

- Creating tasks.
- Editing tasks.
- Deleting tasks.
- Completing tasks.
- Updating task statuses.
- Creating subtasks.
- Editing subtasks.
- Deleting subtasks.
- Testing nested checklist items up to Level 3.
- Archiving tasks.
- Restoring tasks.

**Projects and sections**

- Creating projects.
- Editing projects.
- Archiving projects.
- Restoring projects.
- Creating project sections.
- Editing project sections.
- Deleting project sections.

**Dependencies, comments, and tags**

- Adding task dependencies.
- Removing task dependencies.
- Adding comments.
- Editing comments.
- Deleting comments.
- Creating tags.
- Assigning tags.
- Removing tags.

**Teams**

- Creating teams.
- Editing teams.
- Adding team members.
- Removing team members.
- Deleting teams.

**Import and other operations**

- Importing JSON files.
- Importing CSV files.
- Duplicating tasks.

**Testing procedure:**

1. Blocked the relevant API requests to simulate a network or server failure.
2. Performed the corresponding application operation.
3. Checked whether the application detected the failure.
4. Checked whether appropriate error messages were displayed.
5. Checked whether unsuccessful operations were incorrectly treated as successful.
6. Checked whether existing data remained intact.
7. Unblocked the API requests.
8. Retried the affected operations.
9. Refreshed the application.
10. Checked whether successfully recovered changes persisted.

**Results:**

- Failed API requests were detected.
- Appropriate error messages were displayed.
- Unsuccessful operations did not create the expected records.
- Failed operations were retried successfully after API requests became available again.
- Successfully recovered changes persisted after refreshing the application.
- Task operations passed the failure and recovery checks.
- Subtask operations passed the failure and recovery checks.
- Project operations passed the failure and recovery checks.
- Section operations passed the failure and recovery checks.
- Dependency operations passed the failure and recovery checks.
- Comment operations passed the failure and recovery checks.
- Tag operations passed the failure and recovery checks.
- Team operations passed the failure and recovery checks.
- Failed JSON imports did not import the test data.
- Failed CSV imports did not import the test data.
- Both imports succeeded after requests were restored.
- Task duplication failed as expected while its API request was blocked.
- Task duplication succeeded after requests were restored.

**Issue identified:**

- During a failed task-edit operation, the updated task title temporarily appeared to have been saved.
- The tag-saving API request had failed.
- After refreshing the application, the title reverted to its previous value.
- This indicates a partial-save inconsistency.
- The interface temporarily displayed an update that had not been fully persisted.

**Remaining untested:**

- Other possible API failure scenarios.
- Combinations of simultaneous API failures.
- Extended network interruptions.
- Recovery under prolonged unstable connectivity.
- Concurrent changes from multiple users while API requests are failing.

### 4.17 End-to-End Testing Summary

#### 4.17.1 Testing Coverage

Manual end-to-end testing covered the following user workflows:

- Project and section creation and management.
- Task creation, editing, deletion, completion, and status updates.
- Subtask and nested checklist management, including multiple nesting levels.
- Task filtering and organisation.
- Task updates and visibility across List, Kanban, Calendar, and Timeline views.
- Task dependencies and circular-dependency prevention.
- Overdue task handling and date-related behaviour.
- Form validation and rejection of invalid submissions.
- Data persistence after normal and hard browser refreshes.
- JSON and CSV import and export.
- Failed API request handling and recovery after network access was restored.

#### 4.17.2 Overall Results

The documented manual workflows produced the expected results within their tested scope:

- Projects and sections were created and displayed under the correct project.
- Tasks, subtasks, and nested checklist items were created and updated successfully in the tested workflows.
- Circular task dependencies were rejected.
- An incomplete task with a past due date displayed the overdue indicator in List View.
- Empty task titles were rejected.
- A valid task could be created without a project assignment.
- Tested task data remained available after normal and hard refreshes.
- Valid JSON files were imported successfully.
- Valid CSV files were imported successfully.
- Invalid JSON files were rejected.
- Invalid CSV files were rejected.
- Failed API requests were tested across task management, subtasks, projects, sections, dependencies, comments, tags, teams, imports, and task duplication.
- The tested operations could be retried after requests were restored.

#### 4.17.3 Issues and Remaining Untested Scenarios

**Identified issue:**

- A partial-save inconsistency was identified during failed task-edit testing.
- The title temporarily appeared updated even though the tag-saving request had failed.
- The title reverted after refreshing the application.

**Remaining untested or not fully verified:**

- Data persistence after signing out and signing back in.
- Team import and export, which are not supported by the current JSON/CSV functionality.
- Additional combinations of invalid task-field submissions.
- Extended network interruptions.
- Simultaneous API failures.
- Independent verification of underlying database contents after invalid import attempts.
- Additional concurrent multi-user changes during API failures.

#### 4.17.4 Conclusion

- The manual end-to-end tests exercised the application's main project and task workflows.
- Nested checklist operations were tested.
- Form validation was tested.
- Cross-view updates were tested.
- Refresh persistence was tested.
- Import and export workflows were tested.
- API failure recovery was tested.
- The tested workflows generally produced the expected results.
- The partial-save inconsistency and scenarios outside the test scope have been recorded rather than treated as passed tests.

---

## 5. Regression Testing and Final Verification

This section records the final checks performed after development and testing changes. It distinguishes automated checks from manual browser verification.

### 5.1 Complete Automated Test Suite

**What was tested:**

- The complete automated test suite was executed using Vitest.
- Existing application functionality was checked after implementation and testing-related changes.

**Command:**

```bash
npx vitest run
```

**Results:**

- Test files passed: 15.
- Test files failed: 0.
- Tests passed: 144.
- Tests failed: 0.

**Result:**

- All 144 tests passed across 15 test files.

**Remaining untested:**

- Passing the automated suite does not prove that every possible user workflow has been tested.
- Passing the automated suite does not prove that every live database operation has been tested.
- Passing the automated suite does not prove that every browser environment has been tested.
- Passing the automated suite does not prove that every edge case has been tested.
- The specific gaps are recorded in the relevant sections above.

### 5.2 TypeScript Validation

**What was tested:**

- TypeScript validation was executed to identify type errors in the project.

**Command:**

```bash
npx tsc --noEmit
```

**Results:**

- The command completed without reporting errors.
- TypeScript errors: 0 reported.

**Result:**

- TypeScript validation passed.

**Remaining untested:**

- This check verifies TypeScript compilation.
- It does not test runtime behaviour.
- It does not test application workflows.

### 5.3 Code Formatting Verification

**What was tested:**

- Prettier was used to format source files.
- Prettier was used to check formatting across the project.

**Commands:**

```bash
npx prettier --write src
npx prettier --check .
```

**Results:**

- Source files were formatted.
- Formatting issues in the remaining project configuration, documentation, and supporting files were corrected.
- The final project-wide check reported: `All matched files use Prettier code style!`

**Result:**

- All checked project files passed Prettier formatting verification.

**Remaining untested:**

- Formatting verification checks code style.
- It does not verify application correctness.
- It does not verify runtime behaviour.

### 5.4 Production Build Verification

**What was tested:**

- The production build was executed to verify that TypeScript build compilation and Vite production bundling completed successfully.

**Command:**

```bash
npm run build
```

**Results:**

- TypeScript build: Passed.
- Modules transformed: 1,017.
- Vite production build: Completed successfully.
- Build errors: 0.

**Known warning:**

- Vite reported that the generated JavaScript bundle exceeded its default 500 kB minified chunk-size warning threshold.
- The generated JavaScript bundle was approximately 1.64 MB before gzip compression.
- The generated JavaScript bundle was approximately 464.34 kB after gzip compression.
- This warning did not prevent the production build from completing.

**Result:**

- The production build passed without TypeScript errors.
- The production build passed without build errors.
- The bundle-size warning remains a potential future performance-optimisation item.

**Remaining untested:**

- A successful production build does not, by itself, verify every feature in the deployed production environment.

### 5.5 Browser Console Verification

**What was tested:**

- Opened the application in the browser.
- Inspected the Chrome Developer Tools Console.
- Checked for red error messages during the verification session.

**Results:**

- Browser console errors: None reported.

**Result:**

- No browser console errors were observed during the manual verification.

**Remaining untested:**

- This was a manual check during the tested session.
- It does not establish that no console errors can occur in every browser, environment, or application scenario.

### 5.6 Network Request Verification

**What was tested:**

- Opened the Network panel in Chrome Developer Tools.
- Selected the Fetch/XHR request filter.
- Reloaded the application.
- Accessed Dashboard.
- Accessed Board.
- Accessed Calendar.
- Accessed Timeline.
- Checked the requests for failed statuses.

**Results:**

- Failed network requests: None reported.
- No failed Fetch/XHR requests were observed during the verification.

**Result:**

- No failed Fetch/XHR requests were reported during the tested verification session.

**Remaining untested:**

- Every possible API operation was not covered by this check.
- Prolonged network interruption was not covered by this check.
- Server outages were not covered by this check.
- Concurrent request scenarios were not covered by this check.
- Failure and recovery scenarios tested separately are documented in Section 4.16.

### 5.7 Final Verification Summary

| Check                        | Status               |
| ---------------------------- | -------------------- |
| Automated Test Suite         | 144 passed, 0 failed |
| TypeScript Validation        | 0 errors             |
| Prettier Formatting          | Passed               |
| Production Build             | Passed               |
| Browser Console Verification | No errors            |
| Network Request Verification | No failed requests   |

**Result:**

- All verification checks completed successfully.

**Known issues and remaining limitations:**

- Actual database persistence and database-level behaviour for operations covered only by mocked Supabase API tests have not been fully verified.
- Sign-out/sign-in persistence remains unverified for the specific workflows identified earlier.
- Extended network interruptions require further testing.
- Simultaneous API failures require further testing.
- Concurrent multi-user updates require further testing.
- The partial-save inconsistency identified during failed task-edit testing remains documented for further investigation.
- The production JavaScript bundle exceeds Vite's default 500 kB warning threshold, although the production build succeeds.

These limitations are recorded to distinguish completed checks from scenarios that were not fully verified.

### 5.8 Final Conclusion

- The Advanced Task Management System completed the documented unit testing activities.
- The Advanced Task Management System completed the documented component testing activities.
- The Advanced Task Management System completed the documented integration testing activities.
- The Advanced Task Management System completed the documented manual end-to-end testing activities.
- Final regression and verification checks were performed.

**Final automated test results:**

- Tests passed: 144.
- Tests failed: 0.
- Test files passed: 15.
- Test files failed: 0.

**Final verification results:**

- TypeScript validation completed without reported errors.
- All checked project files passed Prettier formatting verification.
- The production build completed successfully.
- No browser console errors were reported during the manual browser checks.
- No failed Fetch/XHR requests were reported during the final network verification.

**Known issues and limitations:**

- The production build produced a non-fatal bundle-size warning.
- A partial-save inconsistency was identified during failed task-edit testing.
- Some live database behaviours were not fully verified.
- Some concurrency scenarios were not fully verified.
- Some application workflows were not fully verified.

**Overall outcome:**

- The application passed the completed tests and final verification checks within the documented scope.
- The results provide evidence that the tested functionality remained operational.
- A production build could be generated successfully.
- The remaining limitations and identified issue are explicitly documented.
- These limitations should not be interpreted as verified or resolved.
