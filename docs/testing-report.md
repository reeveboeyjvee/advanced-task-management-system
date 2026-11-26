# Advanced Task Management System — Testing Report

## 1. Unit Tests for Business Rules

### 1.1 Task Creation Validation — Component Tests

Implemented automated component tests using Vitest and React Testing Library to verify task creation validation. The tests check that empty and whitespace-only task titles are rejected, due dates earlier than start dates are rejected, and valid task titles are trimmed before submission.

**Test Results:** 4 tests passed, 0 failed.

**Remaining Tests:** Additional task creation scenarios involving API persistence and complete application workflows require integration and end-to-end testing.

### 1.2 Task Editing Validation — Component Tests

Implemented automated component tests using Vitest and React Testing Library to verify task editing validation. The tests check that whitespace-only titles are rejected, due dates earlier than start dates are rejected, and valid task titles are trimmed before submission when editing an existing task.

**Test Results:** 3 tests passed, 0 failed.

**Remaining Tests:** Additional task editing scenarios involving API persistence and updates across application views require further testing.

### 1.3 Task Completion Rules — Hook Tests

Implemented automated hook tests using Vitest and React Testing Library to verify task completion rules. The tests check that tasks can be completed when no dependencies exist or when all required tasks are completed. They also verify that completion is rejected when a required task is incomplete or missing, and that failed API requests are handled without updating application state.

**Test Results:** 5 tests passed, 0 failed.

**Remaining Tests:** Task completion persistence and synchronisation across application views require further integration and workflow testing.

### 1.4 Task Deletion Rules — Hook Tests

Implemented automated hook tests using Vitest and React Testing Library to verify task deletion behaviour. The tests check successful deletion, shared-state updates, handling of failed API requests, and restoration through the Undo action.

**Test Results:** 3 tests passed, 0 failed.

**Remaining Tests:** Supabase soft-deletion and restoration of nested subtasks require integration testing.

### 1.5 Subtask Creation Rules — Hook Tests

Implemented automated hook tests using Vitest and React Testing Library to verify subtask creation rules. The tests check successful creation under a valid parent task, rejection of missing, archived, or deleted parent tasks, rejection of whitespace-only titles, and prevention of nesting beyond the maximum supported depth.

**Test Results:** 6 tests passed, 0 failed.

**Remaining Tests:** Subtask persistence, deletion, and other nested-task operations require further integration and workflow testing.

### 1.6 Subtask Completion Rules — Hook Tests

Implemented automated hook tests using Vitest and React Testing Library to verify subtask completion behaviour. The tests check that subtasks can be completed successfully and that failed API requests are handled without updating application state.

**Test Results:** 2 tests passed, 0 failed.

**Remaining Tests:** Additional subtask completion scenarios, including persistence and synchronisation with parent tasks and other views, require further testing.

### 1.7 Circular Dependency Prevention — Unit Tests

Implemented automated unit tests using Vitest to verify circular task dependency detection. The tests cover tasks without existing dependencies, valid dependency additions, direct and indirect circular dependencies, self-dependencies, unrelated dependency chains, and repeated dependency paths.

**Test Results:** 7 tests passed, 0 failed.

**Remaining Tests:** No remaining circular dependency detection scenarios identified within the current test scope.

### 1.8 Task Dependency Validation — API Tests

Implemented automated API tests using Vitest to verify that invalid task dependencies are rejected before they can be created. The tests cover self-dependencies, missing tasks, dependencies involving subtasks, archived or deleted tasks, dependencies between different projects, and duplicate dependencies in shared application state and the database.

**Test Results:** 8 tests passed, 0 failed.

**Remaining Tests:** Additional integration testing of dependency persistence and database behaviour may be required.

### 1.9 Overdue Task Detection — Unit Tests

Implemented automated unit tests using Vitest to verify overdue task detection. The tests check that tasks with past due dates are identified as overdue, while tasks due today or in the future are not. They also verify that completed, archived, deleted, undated, and invalid-date tasks are excluded from overdue results.

**Test Results:** 9 tests passed, 0 failed.

**Remaining Tests:** No remaining overdue detection scenarios identified within the current test scope.

### 1.10 Date Utility and Boundary Handling — Unit Tests

Implemented automated unit tests using Vitest to verify date conversion, parsing, and formatting behaviour. The tests check that start dates are converted to midnight Malaysia time, due dates are converted to 11:59 PM Malaysia time, and UTC timestamps are correctly parsed and formatted using the Malaysia calendar date. Invalid dates, empty date values, and timestamps without explicit timezones are also tested.

**Test Results:** 10 tests passed, 0 failed.

**Remaining Tests:** Additional date-related integration and application workflow scenarios require further testing.

### 1.11 Multiple Filter Conditions (AND Logic) — Unit Tests

Implemented automated unit tests using Vitest to verify that multiple task filters are applied together using AND logic. The tests check that tasks must match both the selected status and priority, search text, project and assignee, or tag and status conditions to appear in the filtered results.

**Test Results:** 3 tests passed, 0 failed.

**Remaining Tests:** Additional filtering behaviour involving application-level interactions requires further component and workflow testing.

### 1.12 Task Sorting — Unit Tests

Implemented automated unit tests using Vitest to verify task sorting across the supported sorting fields and directions. The tests check alphabetical title sorting, priority and workflow status ordering, project and assignee name sorting, and due date sorting. They also verify that tasks with missing dates remain at the bottom when sorting in descending order and that the original task array is not modified.

**Test Results:** 9 tests passed, 0 failed.

**Remaining Tests:** Interactive sorting behaviour in the List View requires further component testing.

### 1.13 Filtering Before Sorting — Unit Tests

Implemented an automated unit test using Vitest to verify that task filtering is applied before sorting. The test checks that only tasks matching the selected filter conditions are included in the final sorted results.

**Test Results:** 1 test passed, 0 failed.

**Remaining Tests:** Additional testing of the complete List View filtering and sorting workflow requires component or end-to-end testing.

### 1.14 Invalid Filter Combinations — Unit Tests

Implemented automated unit tests using Vitest to verify that conflicting filter conditions correctly exclude tasks from the results. The tests cover conflicting project and assignee conditions, incompatible date presets, and custom date ranges where the starting date is later than the ending date.

**Test Results:** 5 tests passed, 0 failed.

**Remaining Tests:** No remaining invalid filter combination scenarios identified within the current unit testing scope.

## 1.15 Unit Testing Summary

**Total Test Results:** 75 tests passed, 0 failed across 7 individually executed test files.

All 14 unit testing checklist items have been completed. This does not mean the entire assignment testing requirement is complete. Component testing beyond the existing TaskForm tests, API and persistence integration testing, and end-to-end workflow testing remain to be addressed.

---

## 2. Component Tests — UI and Interactions

### 2.1 Task Creation Form

Implemented component tests using Vitest and React Testing Library to verify the task creation form.

The tests cover:
- Displaying the correct default values when creating a new task.
- Updating form fields when users enter or change task details.
- Submitting task details with the correct values.
- Trimming whitespace from task titles and descriptions before submission.

**Test Results:**
- `src/components/tasks/TaskForm.test.tsx`
- 3 creation form tests passed, with 0 failures.

**Remaining Tests:**
- Project selection and section filtering.
- Tag selection interactions.
- Draft persistence and clearing.

### 2.2 Task Editing Form

Implemented component tests to verify the task editing form using existing task data.

The tests cover:
- Displaying and editing an existing task.
- Updating the task title.
- Trimming whitespace from the updated task title.
- Submitting valid edited task data.

**Test Results:**
- `src/components/tasks/TaskForm.test.tsx`
- 2 editing-specific tests passed, with 0 failures.

**Remaining Tests:**
- Editing other task details and optional fields.
- Project, section, assignee, and tag editing interactions.
- Cancelling task edits.

### 2.3 Invalid Form Submissions

Implemented component tests to verify that the task form rejects invalid submissions.

The tests cover:
- Rejecting an empty task title.
- Rejecting a task title containing only whitespace.
- Rejecting a due date earlier than the start date.
- Applying validation to both new and existing tasks.
- Preventing the submission callback from being called when validation fails.

**Test Results:**
- `src/components/tasks/TaskForm.test.tsx`
- 5 invalid-submission tests passed, with 0 failures.

**Remaining Tests:**
- Additional invalid combinations involving optional task fields.
- Invalid project, section, assignee, and recurrence selections, where applicable.

### 2.4 Validation Error Messages

Implemented component tests to verify that appropriate validation messages are displayed when users submit invalid task details.

The tests cover:
- Displaying an error when the task title is empty.
- Displaying an error when the task title contains only whitespace.
- Displaying an error when the due date is earlier than the start date.
- Verifying the validation messages for both task creation and editing.

**Test Results:**
- `src/components/tasks/TaskForm.test.tsx`
- 5 validation-message assertions passed across the invalid-submission tests.
- All expected validation messages were verified.

**Remaining Tests:**
- Validation messages for other invalid form conditions.
- Clearing or updating validation messages after users correct their input.

### 2.5 Task Completion Interactions

Implemented component tests using Vitest and React Testing Library to verify task completion through the Kanban board.

The tests cover:
- Completing a task by moving it into the Done column.
- Preventing task completion while dependency information is loading.
- Preventing completion when a prerequisite task is unfinished.
- Restoring the original task when saving the completion update fails.

**Test Results:**
- `src/features/board/KanbanBoard.test.tsx`
- 4 tests passed, with 0 failures.

### 2.6 Task Deletion Confirmation and Undo

Implemented component tests using Vitest and React Testing Library to verify the task deletion confirmation and Undo workflow.

The tests cover:
- Opening the delete confirmation menu.
- Cancelling deletion without removing the task.
- Confirming task deletion.
- Displaying the deletion success notification.
- Restoring the deleted task using the Undo action.
- Verifying the appropriate state updates after deletion and restoration.

**Test Results:**
- `src/features/list/TaskDeletion.test.tsx`
- 3 tests passed, with 0 failures.

### 2.7 Subtask Creation and Completion Interactions — Component Tests

Implemented automated component tests using Vitest and React Testing Library in `src/components/tasks/TaskDialog.test.tsx`.

Four tests passed:
1. Verified that creating a subtask calls `addTask` with the correct parent task ID, project ID, and section ID.
2. Verified that empty and whitespace-only subtask titles cannot be submitted.
3. Verified that selecting a subtask checkbox optimistically updates its completion state and calls `editTask` with the Done status.
4. Verified that the checkbox returns to its original unchecked state when saving the completion fails.

**Remaining coverage:** Additional subtask interactions, including other validation conditions and broader integration with the task list, have not been covered by these tests.

### 2.8 Multiple Filters Through the UI — Component Tests

Implemented automated component tests using Vitest and React Testing Library in `src/features/list/FilterBar.test.tsx`.

Seven tests passed:

1. Verified that status, priority, and project filters can be changed through the UI.
2. Verified that assignee and tag filters can be changed through the UI.
3. Verified that the due-date preset can be changed through the UI.
4. Verified that custom date range inputs display the selected dates and trigger the appropriate callbacks when changed.
5. Verified that the grouping selection can be changed through the UI.
6. Verified that clicking Clear filters calls the corresponding callback.
7. Verified that assignee and tag filters are disabled while their data is loading.

**Remaining coverage:** The component tests verify filter interactions and callback behaviour. They do not independently verify the resulting filtered task list, which is covered separately by business logic unit tests.

### 2.9 Dependency Creation and Rejection of Circular Dependencies

Implemented automated component tests using Vitest and React Testing Library in `src/components/tasks/TaskDialog.test.tsx`.

**Tests performed:**
- Verified that selecting a prerequisite task and clicking Add creates the dependency with the correct task IDs.
- Verified that a circular dependency is rejected and the corresponding validation error message is displayed.
- Verified that rejected dependencies are not added to the dependency state.

**Result:** 2 tests passed.

**Remaining limitations:** These tests cover dependency creation and circular dependency rejection through the TaskDialog UI. Other dependency interactions, such as removing an existing dependency, are not covered here.

### 2.10 Loading, Error, Success, and Empty States

Implemented automated component tests using Vitest and React Testing Library in `src/components/tasks/TaskDialog.test.tsx`.

**Tests performed:**
- Verified that the dependency loading message appears and dependency controls are disabled while data is loading.
- Verified that dependency loading errors are displayed and the Retry button calls the refresh function.
- Verified that empty messages appear when no checklist items or dependency relationships exist.
- Verified that a success toast appears after a dependency is added (covered in Section 2.9).

**Result:** 3 additional state tests passed. The success state is covered by the existing dependency creation test.

**Remaining limitations:** These tests cover the loading, error, success, and empty states in the TaskDialog dependency and checklist sections. Other components and pages may have additional states that are not covered here.

### 2.11 Keyboard Interactions

Implemented automated component tests using Vitest and React Testing Library in `src/components/tasks/TaskDialog.test.tsx`.

**Tests performed:**
- Verified that Shift+Tab moves focus to the last control when focus is on the first control.
- Verified that Tab moves focus to the first control when focus is on the last control.
- Verified that focus is returned inside the dialog when it is outside the dialog.
- Verified that the dialog cancel event triggers the close handler.

**Result:** 4 tests passed.

**Remaining limitations:** Keyboard interaction tests currently focus on TaskDialog. Other components and pages may have keyboard interactions that are not covered.

### 2.12 Unit Testing Summary

Implemented automated unit tests using Vitest to verify the application's business logic, validation rules, task operations, dependency rules, date handling, filtering, and sorting.

**Test coverage includes:**
- Task creation and editing validation.
- Task completion, deletion, and subtask operations.
- Circular dependency prevention and dependency validation.
- Overdue task detection and date boundary handling.
- Multiple filter conditions and invalid filter combinations.
- Task sorting and filtering behaviour.

**Test Results:**
- 7 test files executed individually.
- 75 tests passed.
- 0 failures.
Result: All 14 business logic testing requirements listed in Section 1 have been completed and verified.

Remaining limitations: The tests cover the specified business logic and validation rules. They do not establish that every possible application scenario or edge case has been tested.

---

## 3. Integration Tests for API and Persistence

### 3.1 Task and Project Data Operations

[Describe tests for creating, retrieving, updating, and deleting data through the API and Supabase.]

**Test Results:** [Record the test results.]

**Remaining Tests:** [Record the API operations or failure scenarios not yet tested.]

### 3.2 Data Persistence and Refresh

[Describe tests verifying that saved data remains available after refreshing the application.]

**Test Results:** [Record the test results.]

**Remaining Tests:** [Record any persistence scenarios not yet tested.]

### 3.3 API Errors and Conflicting Updates

[Describe tests for failed API requests, network errors, invalid data, and conflicting updates.]

**Test Results:** [Record the test results.]

**Remaining Tests:** [Record any error-handling scenarios not yet tested.]

---

## 4. End-to-End Workflow Tests

### 4.1 Task Management Workflow

[Describe tests covering task creation, editing, completion, deletion, and subtasks.]

**Test Results:** [Record the test results.]

**Remaining Tests:** [Record any incomplete workflow scenarios.]

### 4.2 Cross-View Synchronisation

[Describe tests verifying that task changes are reflected across List, Kanban, Calendar, and other views.]

**Test Results:** [Record the test results.]

**Remaining Tests:** [Record any view combinations not yet tested.]

### 4.3 Import and Export

[Describe tests for valid imports, invalid imports, data preservation, and export functionality.]

**Test Results:** [Record the test results.]

**Remaining Tests:** [Record any import or export scenarios not yet tested.]

---

## 5. Regression Testing and Final Verification

### 5.1 Automated Test Suite

[Record the results of running the complete automated test suite.]

**Test Results:** [Record the total passed, failed, and skipped tests.]

### 5.2 TypeScript and Production Build

[Record the results of TypeScript validation and the production build.]

**Test Results:** [Record whether errors were found and any relevant warnings.]

### 5.3 Final Testing Summary

**Overall Testing Status:** [Summarise the completed testing.]

**Remaining Untested Scenarios:** [Clearly identify any required scenarios that could not be tested or remain incomplete.]

**Conclusion:** [Summarise the application's testing outcome and readiness for demonstration.]