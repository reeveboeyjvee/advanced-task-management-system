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

### 1.15 Unit Testing Summary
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

### 2.12 Component Testing Summary
Implemented automated component tests using Vitest to verify the application's business logic, validation rules, task operations, dependency rules, date handling, filtering, and sorting.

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

## 3. Integration Tests — API and Persistence

### 3.1 Task Creation Through Supabase
Implemented an automated API test using Vitest to verify task creation through the Supabase client.

**What was tested:**
- Generating a unique task ID.
- Submitting the task data to the Supabase `tasks` table.
- Retrieving the newly created task.
- Recording the task creation in the audit log.
- Returning the created task successfully.

**Result:** Task creation through the API layer passed the automated test.

**Remaining limitations:** The Supabase client was mocked during testing. This test verifies the API workflow but does not confirm actual database persistence or behaviour against a live Supabase database.

### 3.2 Editing Existing Tasks Through Supabase
Implemented an automated API test using Vitest to verify that an existing task can be updated through the Supabase client.

**What was tested:**
- Retrieving the existing task before updating.
- Sending the updated task title to Supabase.
- Returning the updated task record.
- Recording the task update in the audit log.

**Result:** The task editing API test passed.

**Remaining limitations:** The Supabase client was mocked during testing. This verifies the API update workflow but does not confirm that changes are persisted in a live database or that concurrent updates are handled correctly.

### 3.3 Completing Tasks and Saving Status Changes
Implemented an automated API test using Vitest to verify that a task's status can be updated through the Supabase client.

**What was tested:**
- Sending a task status update through the Supabase API.
- Retrieving the updated task record.
- Verifying that the returned task contains the updated status.

**Result:** The task status update API test passed.

**Remaining limitations:** The Supabase client was mocked during testing. This verifies the status update API workflow but does not confirm that the status change is persisted in a live database or reflected after an application refresh.

### 3.4 Deleting Tasks Through Supabase
Implemented an automated API test using Vitest to verify the task deletion workflow through the Supabase client.

**What was tested:**
- Retrieving active tasks before deletion.
- Soft-deleting a task by updating its `deleted_at` field.
- Verifying the task ID used in the deletion query.
- Returning the deleted task record.
- Recording the deletion in the audit log.

**Result:** The task deletion API test passed.

**Remaining limitations:** The Supabase client was mocked during testing. The test does not verify actual database changes in a live Supabase database. Deletion of nested subtasks and database-level persistence have not been verified by this test.

### 3.5 Subtask Creation and Completion Through Supabase
Implemented automated API tests using Vitest to verify subtask creation and completion through the Supabase client.

**What was tested:**
- Retrieving active tasks to validate the proposed parent task.
- Creating a subtask with the correct `parent_task_id`.
- Retrieving the newly created subtask record.
- Updating an existing subtask's status to `Done`.
- Verifying that the completed subtask retains its parent task relationship.
- Recording the subtask status change in the audit log.

**Result:** Both subtask creation and completion API tests passed.

**Remaining limitations:** The Supabase client was mocked during testing. Actual database persistence and live database behaviour have not been verified.

### 3.6 Task and Project Relationships
Implemented automated API tests using Vitest to verify task relationships with projects and sections.

**What was tested:**
- Creating a task with the correct `project_id` and `section_id`.
- Verifying that the created task returns the correct project and section IDs.
- Updating an existing task's project and section assignments.
- Verifying that the `update_task_project_assignment` Supabase RPC function is called with the correct parameters.
- Verifying that the updated task returns the correct project and section relationships.

**Result:** Both task creation and project reassignment tests passed.

**Remaining limitations:** The Supabase client and RPC function were mocked. Actual database foreign-key constraints, project-section integrity, and live database persistence have not been verified.

### 3.7 Dependency Relationships and Database Integrity
Implemented automated API tests using Vitest to verify task dependency creation, validation, and deletion through the Supabase client.

**What was tested:**
- Rejecting self-dependencies.
- Rejecting dependencies when either task cannot be found.
- Rejecting dependencies involving subtasks, archived tasks, or deleted tasks.
- Rejecting dependencies between tasks belonging to different projects.
- Rejecting duplicate dependencies in shared state and in the database lookup.
- Creating a valid dependency and verifying the inserted task IDs and returned record.
- Rejecting circular dependency relationships.
- Deleting an existing dependency by its ID.
- Propagating errors when retrieving task records or inserting a dependency fails.

**Result:** All 13 dependency API tests passed.

**Remaining limitations:** Supabase queries were mocked. Actual database persistence, foreign-key and unique constraints, RLS policies, and database transaction or concurrency behaviour have not been verified against a live Supabase database.

### 3.8 Failed API Requests
Implemented automated API tests using Vitest to verify error handling when Supabase requests fail during task creation, editing, and deletion.

**What was tested:**
- Propagating an error when inserting a new task fails.
- Propagating an error when retrieving a newly created task fails.
- Propagating an error when retrieving an existing task before editing fails.
- Propagating an error when updating an existing task fails.
- Propagating an error when retrieving active tasks before deletion fails.
- Propagating an error when the task deletion request fails.
- Verifying that audit log entries are not recorded when the tested database operations fail.

**Test Results:**
- Test file: `src/api/taskApi.test.ts`
- Tests executed: 15
- Tests passed: 15
- Failures: 0

**Result:** All tested task API failure-handling scenarios passed.

**Remaining limitations:** The Supabase client was mocked during testing. Actual network disconnections, server outages, malformed API responses, and live database failures have not been verified.

### 3.9 Unavailable Network Connections
Implemented an automated API test using Vitest to verify how task creation handles a simulated network connection failure.

**What was tested:**
- Simulating a network request failure during task creation.
- Verifying that the network error is propagated to the caller.
- Verifying that no audit log entry is recorded when the request fails.

**Test Results:**
- Test file: `src/api/taskApi.test.ts`
- Tests executed: 16
- Tests passed: 16
- Failures: 0

**Result:** The simulated network failure was handled correctly.

**Remaining limitations:** The test mocks the Supabase response and does not simulate an actual internet disconnection, server outage, or connection timeout.

### 3.10 Invalid API Responses
Implemented automated API tests using Vitest to verify how task creation and editing handle unexpected empty responses from Supabase.

**What was tested:**
- Handling a `null` response when retrieving a newly created task.
- Handling a `null` response when retrieving an existing task before editing.
- Handling a `null` response after updating a task.
- Handling a `null` response after updating a task's project assignment through the Supabase RPC.
- Verifying that the expected errors are thrown and audit logs are not recorded when these responses occur.

**Test Results:**
- Test file: `src/api/taskApi.test.ts`
- Tests executed: 20
- Tests passed: 20
- Failures: 0

**Result:** All tested empty-response scenarios were handled correctly.

**Remaining limitations:** Other malformed response structures have not been tested. The Supabase client was mocked during testing.

### 3.11 Refreshing the Application Without Losing Persisted Data
Manually tested application data persistence by refreshing the browser.

**What was tested:**
- Confirming that an existing saved task remained visible after refreshing the application.
- Verifying that persisted task data was retained after the application reloaded.

**Test Results:**
- Method: Manual browser testing
- Result: Passed

**Remaining limitations:** Only the tested task's persistence after a browser refresh was verified. Other data types and simultaneous updates were not covered by this test.

### 3.12 Existing Records Remain Unchanged When Invalid Imported Data Is Rejected
Manually tested JSON and CSV imports using deliberately invalid test files.

**What was tested:**
- Importing a JSON file with an unsupported export format.
- Verifying that the application rejected the invalid JSON file.
- Importing a CSV file containing an unsupported priority value (`Critical`).
- Verifying that the application rejected the invalid CSV file.
- Confirming that existing records remained unchanged after both rejected imports.

**Test Results:**
- JSON import: Rejected as expected.
- CSV import: Rejected as expected.
- Existing records: Remained unchanged after both attempts.

**Result:** Both import validation scenarios passed. Invalid imported data did not modify existing records.

**Method:** Manual application testing.

### 3.13 Conflicting Updates
Manually tested conflicting task updates using two browser tabs.

**What was tested:**
- Opening the same task in two browser tabs.
- Updating and saving the task title in Tab 1.
- Updating and saving the same task title in Tab 2 without refreshing Tab 2.
- Refreshing Tab 1 to verify the final persisted task title.

**Test Results:**
- Tab 1 update: Saved successfully.
- Tab 2 update: Saved successfully.
- Final persisted title: `Conflict Test - Tab 2`.
- The later update overwrote the earlier update.

**Result:** Both updates were accepted, and the latest saved value persisted.

**Remaining limitations:** The application does not appear to detect or prevent stale concurrent updates in this tested scenario. Conflict detection, version checking, and user notifications were not verified.

### 3.14 Integration Testing Summary
Completed automated API testing and manual application testing to verify task operations, data persistence, error handling, import validation, and conflicting updates.

**Automated Testing:**
- Tested task creation, editing, status updates, and deletion through the Supabase API layer.
- Tested subtask creation, completion, and parent-task relationships.
- Tested project assignments and task dependency validation.
- Tested failed API requests and simulated network failures.
- Tested handling of unexpected empty API responses.
- Verified that failed operations and unexpected responses do not create audit log entries in the tested scenarios.

**Manual Testing:**
- Verified that saved task data remained available after refreshing the application.
- Tested invalid JSON and CSV imports and confirmed that existing records remained unchanged.
- Tested conflicting task updates using two browser tabs and verified that the latest saved update persisted.

**Overall Test Results:**
- All 13 integration testing checklist items completed.
- Task API test file: 20 tests passed, 0 failures.
- Dependency API test file: 13 tests passed, 0 failures.
- Manual application tests: All tested scenarios passed.

**Remaining Limitations:**
- Automated API tests used a mocked Supabase client and did not verify all operations against a live database.
- Actual network disconnections and server outages were not tested.
- Other malformed API response structures remain untested.
- Database-level constraints, transactions, and concurrency handling were not fully verified.
- The tested conflicting updates demonstrated that later updates overwrite earlier updates; automatic conflict detection was not verified.

**Conclusion:** All planned integration testing scenarios were completed successfully. The tests verified the expected API workflows, error handling, persistence behaviour, import validation, and update behaviour within the tested scope.

---

## 4. End-to-End Tests — Complete User Workflows
### 4.1 Creating a Project and Its Sections
**Test Type:** Manual End-to-End Test

**What was tested:**
- Creating a new personal project.
- Creating multiple sections within the project.
- Verifying that the project and its sections appeared correctly in the Projects page.

**Test Results:**
- Successfully created the personal project `E2E Test Project`.
- Successfully created `E2E Section A` and `E2E Section B`.
- Both sections were displayed under the correct project.
- **Result: Passed.**

**What remains untested:**
- Creating a team project.
- Creating sections in a team project.
- Editing or deleting projects and sections as part of this workflow.

### 4.2 Creating a Task Inside a Project
**Test Type:** Manual End-to-End Test

**What was tested:**
- Creating a task within an existing project and section.
- Verifying that the task was associated with the correct project and section.

**Test Results:**
- Created `E2E Test Task Creation` with descriptions Medium priority and To Do status.
- Verified that the task appeared under `E2E Test Project`, within `E2E Section A`.
- **Result: Passed.**

**What remains untested:**
- Creating tasks in other projects and sections.
- Creating tasks in team projects as part of this workflow.

### 4.3 Editing an Existing Task
**Test Type:** Manual End-to-End Test

**What was tested:**
- Editing an existing task's title.
- Verifying that the updated task details were saved correctly.
- Checking that unchanged task properties remained intact.

**Test Results:**
- Updated the title from `E2E Test Task Creation` to `E2E Test Task Edited` including description.
- Verified that the new title and description was displayed.
- Confirmed that the priority remained Medium and the status remained To Do.
- **Result: Passed.**

**What remains untested:**
- Editing other task properties, such as priority, due date, and description, in this specific workflow.

### 4.4 Completing a Task
**Test Type:** Manual End-to-End Test

**What was tested:**
- Changing an existing task's status to Done through the List View status dropdown.
- Verifying that the updated status was saved and displayed.

**Test Results:**
- Changed `E2E Test Task Edited` from To Do to Done using the status dropdown in List View.
- Verified that the task displayed the Done status.
- **Result: Passed.**

**What remains untested:**
- Completing a task through other views, such as Kanban and Calendar.
- Any additional completion-related behaviour beyond the status change.

### 4.5 Deleting a Task
**Test Type:** Manual End-to-End Test

**What was tested:**
- Deleting an existing task through the task list.
- Verifying that the deletion operation completed successfully.

**Test Results:**
- Deleted `E2E Test Task - Edited` from the task list.
- Confirmed that the deletion was successful.
- **Result: Passed.**

**What remains untested:**
- Deletion behaviour for tasks containing subtasks or dependencies in this specific workflow.
- Restoring a deleted task as part of this E2E scenario.

### 4.6 Creating and Completing Subtasks and Nested Checklist Items
**Test Type:** Manual End-to-End Test

**What was tested:**
- Creating a parent task.
- Creating a subtask under the parent task.
- Creating a nested checklist item under the subtask.
- Completing the subtask and nested checklist item.

**Test Results:**
- Created the parent task `E2E Subtask Parent`.
- Created `E2E Subtask Child` under the parent task.
- Created `E2E Nested Checklist Item` under the subtask.
- Changed the subtask status to Done.
- Completed the nested checklist item.
- Verified that the completed subtask and nested checklist item displayed their completed states, while the parent task remained present.
- **Result: Passed.**

**What remains untested:**
- Completing the parent task independently of its descendants.

### 4.7 Applying Multiple Filters Simultaneously
**Test Type:** Manual End-to-End Test

**What was tested:**
- Applying multiple filters simultaneously in List View.
- Verifying that the filtering conditions work together using AND logic.

**Test Results:**
- Selected Status = To Do.
- Selected Priority = Medium.
- Verified that all displayed tasks matched both filter conditions.
- Tasks that did not satisfy both conditions were excluded.
- **Result: Passed.**

**What remains untested:**
- Applying three or more filters simultaneously through the UI.
- Other filter combinations using different statuses and priorities.

### 4.8 Updating a Task in List View and Verifying the Change in Kanban View
**Test Type:** Manual End-to-End Test

**What was tested:**
- Editing a task in List View.
- Verifying that the updated task information is reflected in Kanban View.

**Test Results:**
- Changed the title of `E2E Subtask Parent` to `E2E Subtask Parent - Updated in List` in List View.
- Navigated to Kanban View.
- Verified that the updated title appeared correctly.
- **Result: Passed.**

**What remains untested:**
- Cross-view consistency for other task properties, such as priority and due date, in this specific workflow.

### 4.9 Updating a Task in Kanban View and Verifying the Change in Calendar View    
**Test Type:** Manual End-to-End Test

**What was tested:**
- Editing a task in Kanban View.
- Verifying that the updated task information appears in Calendar View.
- Verifying calendar display after assigning a due date.

**Test Results:**
- Changed the title to `E2E Subtask Parent - Updated in Kanban` in Kanban View.
- Assigned a due date of 28 November 2026.
- Navigated to Calendar View and located the task on the corresponding date.
- Verified that the updated title appeared correctly.
- **Result: Passed.**

**What remains untested:**
- Cross-view consistency for other task properties, such as priority and status, in this specific workflow.

### 4.10 Updating a Task in Calendar View and Verifying the Change in Other Views
**Test Type:** Manual End-to-End Test

**What was tested:**
- Editing a task in Calendar View.
- Verifying that the updated task information is reflected in List View, Kanban View, and Timeline View.

**Test Results:**
- Changed the task title to `E2E Subtask Parent - Updated in Calendar` in Calendar View.
- Navigated to List View and verified that the updated title appeared correctly.
- Navigated to Kanban View and verified that the updated title appeared correctly.
- Set the start date to 27 November 2026 while keeping the due date as 28 November 2026.
- Navigated to Timeline View and verified that the task appeared on the timeline with the correct title and dates.
- **Result: Passed.**

**What remains untested:**
- Cross-view consistency for other task properties, such as priority and status, in this specific workflow.

### 4.11 Rejecting Circular Task Dependencies
**Test Type:** Manual End-to-End Test

**What was tested:**
- Creating a valid task dependency.
- Attempting to create a circular dependency between two tasks.
- Verifying that the application rejects the circular relationship.

**Test Results:**
- Created a dependency where `E2E Dependency Task` depends on `E2E Subtask Parent - Updated in Calendar`.
- Attempted to create the reverse dependency.
- The application successfully rejected the circular dependency.
- **Result: Passed.**

**What remains untested:**
- Circular dependency prevention involving more than two tasks through this specific UI workflow.

### 4.12 Overdue Task Handling
**Test Type:** Manual End-to-End Test

**What was tested:**
- Assigning a past due date to an incomplete task.
- Verifying that the application identifies the task as overdue.

**Test Results:**
- Set `E2E Dependency Task` due date to 26 November 2026.
- Kept the task status as something other than Done.
- Verified that the task displayed the overdue indicator in List View.
- **Result: Passed.**

**What remains untested:**
- Overdue task handling in other views, such as Dashboard and Calendar View, in this specific workflow.

### 4.13 Invalid Form Submission
**Test Type:** Manual End-to-End Test

**What was tested:**
- Submitting the task creation form with an empty title.
- Verifying that the form prevents invalid submission.
- Creating a task without assigning it to a project.

**Test Results:**
- Attempted to save a task with an empty title.
- The form displayed the required-field message: "Please fill in this field."
- Entered a valid title and successfully created the task without selecting a project.
- **Result: Passed.**

**What remains untested:**
- Other invalid task field combinations in this specific workflow.

### 4.14 Refreshing the Application and Verifying Persisted Data
**Test Type:** Manual End-to-End Test

**What was tested:**
- Refreshing the application using a normal browser refresh.
- Refreshing the application using a hard refresh.
- Verifying that existing task data persists after refreshing.

**Test Results:**
- Performed a normal browser refresh.
- Performed a hard refresh.
- Verified that `E2E Subtask Parent - Updated in Calendar` and `E2E Dependency Task` remained available after both refreshes.
- **Result: Passed.**

**What remains untested:**
- Persistence after signing out and signing back in as part of this specific workflow.

### 4.15 Importing and Exporting Data (JSON and CSV)
**Test Type:** Manual End-to-End Test

**What was tested:**
- Exporting application data into JSON format.
- Exporting application data into CSV format.
- Verifying that the exported files can be used for importing data.
- Importing valid JSON and CSV files.
- Importing JSON and CSV files containing invalid data.
- Verifying that invalid imports are rejected without visibly affecting existing records.
- Refreshing the application to verify that successfully imported records persist.

**Test Results:**
- Successfully exported application data into JSON format.
- Successfully exported application data into CSV format.
- Used the exported JSON and CSV files during import testing.
- Successfully imported a valid JSON file containing 1 project, 1 section, and 1 task.
- Verified that the imported JSON records appeared in the application and remained available after refreshing.
- Successfully imported a valid CSV file containing 1 task.
- Verified that the imported task appeared under `E2E JSON Import Test` and remained available after refreshing.
- Imported a JSON file containing an unsupported task priority. The application rejected the import with a validation error.
- Verified that existing projects and tasks remained available after the rejected JSON import.
- Imported a CSV file containing an unsupported task priority. The application rejected the import with a validation error.
- Verified that existing projects and tasks remained available after the rejected CSV import.
- **Result: Passed.**

**What remains untested:**
- Importing and exporting Teams, as team data is not currently included in the JSON/CSV import and export functionality.
- Exporting and importing larger datasets containing multiple projects, sections, tasks, tags, and dependencies.
- Database-level atomicity of failed imports.
- Persistence after signing out and signing back in following an import.

## 4.16 Testing Failed API Requests During Important Workflows
**Test Type:** Manual End-to-End Test

### What was tested:
Tested the application's behaviour when API requests failed during important workflows by using Chrome DevTools Network request blocking.

The following operations were tested:
**1. Tasks and Subtasks**
- Creating, editing and deleting tasks.
- Completing tasks and updating task statuses.
- Creating, editing and deleting subtasks, including nested checklist items up to Level 3.
- Archiving and restoring tasks.

**2. Projects and Sections**
- Creating and editing projects.
- Archiving and restoring projects.
- Creating, editing and deleting project sections.

**3. Dependencies, Comments and Tags**
- Adding and removing task dependencies.
- Adding, editing and deleting comments.
- Creating, assigning and removing tags.

**4. Teams**
- Creating and editing teams.
- Adding and removing team members.
- Deleting teams.

**5. Import and Other Operations**
- Importing JSON files.
- Importing CSV files.
- Duplicating tasks.

For each operation, API requests were blocked to simulate a network or server failure. The application was checked for appropriate error handling, whether unsuccessful operations were prevented from being treated as successful, and whether existing data remained intact.

Afterwards, API requests were unblocked and the affected operations were retried. The application was refreshed to verify that successfully recovered changes persisted.

### Test Results:
- Failed API requests were detected and appropriate error messages were displayed.
- Unsuccessful operations did not create the expected records.
- Failed operations were retried successfully after API requests became available again.
- Successfully recovered changes persisted after refreshing the application.
- Task, subtask, project, section, dependency, comment, tag and team operations passed the failure and recovery checks.
- Failed JSON and CSV imports did not import the test data. Both imports succeeded after API requests were restored.
- Task duplication failed as expected when the API request was blocked and succeeded after requests were restored.

**Issue observed during testing:**
During a failed task-edit operation, the updated task title temporarily appeared to have been saved even though the tag-saving API request had failed. After refreshing the application, the task title reverted to its previous value. This revealed a partial-save inconsistency where the interface temporarily displayed an update that had not been fully persisted.

### What remains untested:
- Other possible API failure scenarios and combinations of simultaneous failures.
- Extended network interruptions and recovery under prolonged unstable connectivity.
- Concurrent changes from multiple users while API requests are failing.

The tested workflows and their recovery procedures passed. The additional scenarios above were outside the scope of this manual test.

## 4.17 End-to-End Testing Summary
**Test Type:** Manual End-to-End Testing

### 4.17.1 Overall Testing Coverage
Manual end-to-end testing was conducted to verify that the application's main features and workflows function correctly when used through the user interface.

The testing covered the following areas:
- Project and section creation, editing and management.
- Task creation, editing, deletion, completion and status updates.
- Subtask and nested checklist management, including multiple nesting levels.
- Task filtering, sorting and organisation.
- Task updates and visibility across application views.
- Task dependencies and prevention of circular dependencies.
- Overdue task handling and date-related behaviour.
- Form validation and rejection of invalid submissions.
- Data persistence after refreshing the application.
- JSON and CSV data import and export.
- Handling of failed API requests and recovery after network access was restored.

### 4.17.2 Overall Testing Results
The completed manual tests verified that the application's main workflows functioned as expected in the tested scenarios.

The following results were confirmed:
- Projects and sections could be created and managed successfully.
- Tasks, subtasks and nested checklist items could be created, updated and deleted.
- Task dependency rules prevented circular dependencies.
- Overdue task handling was verified using a task with a past due date.
- Empty task titles were rejected through form validation, while valid task creation without assigning a project was successful.
- Successfully saved task data remained available after normal and hard refreshes.
- Valid JSON and CSV files could be exported and imported successfully.
- Invalid JSON and CSV imports were rejected, while the existing visible projects, tasks and teams remained available.
- Failed API requests were tested across task management, subtasks, projects, sections, dependencies, comments, tags, teams, imports and task duplication.
- The application recovered successfully when API requests became available again.

### 4.17.3 Issues and Testing Limitations
During failed API request testing, a partial-save inconsistency was identified when editing a task. The updated task title temporarily appeared in the interface even though the tag-saving request had failed. After refreshing the application, the title reverted to its previous value.

The following scenarios were not covered by the completed manual tests:

- Data persistence after signing out and signing back in.
- Team import and export, as the implemented JSON and CSV formats do not include team data.
- Additional combinations of invalid task-field submissions.
- Extended network interruptions and simultaneous API failures.
- Independent verification of the underlying database contents after invalid import attempts.

### 4.17.4 Conclusion
The manual end-to-end testing covered the application's main project and task management workflows, nested checklist operations, validation, data persistence, import and export functionality, and API failure recovery.

The tested workflows generally produced the expected results. Issues and scenarios that could not be fully verified were documented as testing limitations for further investigation.

Overall, the testing provided practical verification of the application through realistic user interactions and helped identify areas that may require further improvement.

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