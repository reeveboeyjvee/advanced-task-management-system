# AI Usage Log

## 1. Purpose of AI Usage

AI tools were used as development assistants throughout the development of the Advanced Task Management System.

They were used to help understand programming concepts, explore implementation approaches, troubleshoot errors, review code, improve code organization and prepare technical documentation.

The development process remained independently managed. I was responsible for understanding the requirements, making implementation decisions, reviewing suggested solutions, integrating code and verifying the completed functionality.

AI-generated suggestions were not automatically accepted. They were reviewed, adapted to the existing project structure and tested before being considered part of the implementation.

## 2. AI Tools Used

| AI Tool        | Purpose                                                                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| ChatGPT        | Programming guidance, code explanations, debugging, implementation planning, reviewing approaches and documentation assistance. |
| GitHub Copilot | Coding assistance and code suggestions within the development environment.                                                      |
| Claude         | Exploring coding approaches, understanding code and troubleshooting development problems, where used.                           |
| Google Gemini  | Research assistance, programming explanations and exploring possible solutions, where used.                                     |

*Only retain the AI tools that were actually used during the project.*

## 3. Development Activities

| Development Area     | How AI Tools Assisted                                                                                           |
| -------------------- | --------------------------------------------------------------------------------------------------------------- |
| React and TypeScript | Understanding React components, hooks, state management and TypeScript types.                                   |
| Supabase Integration | Getting guidance on authentication, database operations, data fetching and persistence.                         |
| Task Management      | Exploring implementation approaches for tasks, projects, subtasks, tags and dependencies.                       |
| List View            | Implementing task tables, sorting, searching, filtering and grouping.                                           |
| Saved Views          | Understanding how to save, edit, rename and delete views with their selected preferences.                       |
| Global Search        | Exploring and troubleshooting application-wide search functionality.                                            |
| Kanban Board         | Understanding drag-and-drop integration, task status updates, dependency validation and keyboard accessibility. |
| UI and Styling       | Debugging CSS issues and improving responsive layouts and theme consistency.                                    |
| Code Organization    | Improving the separation of components, API functions, types and business logic.                                |
| Automated Testing    | Setting up the testing environment and writing component tests.                                                 |
| Documentation        | Preparing technical documentation and recording development decisions.                                          |

## 4. Problems, Questions Asked and AI Assistance

AI assistance was mainly used when I encountered unfamiliar concepts, implementation difficulties or unexpected application behaviour.

I provided relevant code, error messages and implementation context when seeking help. I reviewed the suggested approaches, tried suitable changes and checked the results before deciding whether to use them.

The following records describe important development discussions and problem-solving experiences. Questions are summarised rather than presented as exact chat quotations.

### 4.1 Task Form and Data Persistence

**AI Tool:** GitHub Copilot and ChatGPT

**Important questions:**

- Why were changes made in the task form not consistently saved?
- How should form submission and database updates be handled?
- How can I verify that task changes persist after refreshing the application?

**Problem encountered:**
Changes made through the task form were not consistently reflected in the saved data.

**Solutions attempted:**

- Reviewed the task form submission logic and related data operations.
- Used AI suggestions to investigate possible causes.
- Reviewed and integrated suitable changes.
- Checked TypeScript diagnostics and tested the form behaviour.

**Outcome:**
The implementation was reviewed and tested to verify the task form behaviour and data persistence.

**Lesson learned:**
Form submission involves more than collecting input values. The application must also handle validation, database operations and updates to the shared application state correctly.

### 4.2 List View: Searching, Filtering, Sorting and Grouping

**AI Tool:** ChatGPT

**Important questions:**

- How should multiple filters work together without interfering with one another?
- How can tasks be grouped by different properties while keeping the displayed data consistent?
- How should search, sorting and filtering be organised to avoid unnecessary complexity?

**Problems encountered:**

- Combining multiple filters required careful handling of the selected conditions.
- Grouping tasks by different properties introduced additional data organization requirements.
- Changes to one part of the List View needed to remain consistent with the other view settings.

**Solutions attempted:**

- Reviewed the existing task data and filtering logic.
- Implemented and adjusted the search, filtering, sorting and grouping behaviour in smaller steps.
- Tested individual filters and combinations of filters.
- Checked that grouped results displayed the expected tasks.

**Outcome:**
The List View supports searching, combined filtering, sorting and grouping, with efficient rendering improvements.

**Lesson learned:**
Search, filtering, sorting and grouping should be designed to work together. Separating these responsibilities makes the implementation easier to understand, test and maintain.

### 4.3 Saved Views

**AI Tool:** ChatGPT

**Important questions:**

- How can a saved view preserve its selected filters, sorting, grouping and layout preferences?
- How should users edit, rename and delete saved views?
- How can I verify that saved view changes remain after refreshing the application?

**Problems encountered:**
Saved views needed to preserve multiple settings rather than only storing a view name. Their editing and deletion operations also needed to remain consistent with the saved data.

**Solutions attempted:**

- Reviewed how saved view preferences should be represented and stored.
- Implemented saving, editing, renaming and deleting operations.
- Tested whether the selected preferences were restored correctly.
- Refreshed the application to verify that deleted saved views remained deleted.

**Outcome:**
Saved views support saving filters, sorting, grouping and layout preferences, as well as editing, renaming and deleting saved views.

**Lesson learned:**
A saved view represents a collection of user preferences, not just a name. Its stored settings must be restored and updated consistently.

### 4.4 Kanban Board: Drag-and-Drop Integration

**AI Tool:** ChatGPT

**Important questions:**

- How should drag-and-drop functionality be integrated into the existing Kanban Board?
- How can a task's status be updated when it is dropped into another column?
- How can the existing task update operation be reused instead of duplicating database logic?

**Problems encountered:**

- TypeScript errors occurred while adapting the drag-and-drop implementation to the selected dnd-kit API.
- The earlier implementation approach needed to be replaced when migrating from `@dnd-kit/core` to `@dnd-kit/react`.
- The dragged card initially appeared to move backwards before settling in its destination column.

**Solutions attempted:**

- Reviewed the newer dnd-kit API and its documentation.
- Replaced the earlier drag-and-drop setup with `DragDropProvider`, `useDraggable` and `useDroppable`.
- Connected draggable task cards to status-based drop targets.
- Reused the existing `editTask()` operation to update task statuses.
- Tested moving tasks between columns and checked that the updated status was saved.

**Outcome:**
Tasks can be moved between Kanban columns, and valid status changes are reflected in the application and persisted in Supabase.

**Lesson learned:**
A drag-and-drop interaction must update the underlying application data, not just change the card's visual position. Understanding the library API and reusing existing business logic helps maintain consistency.

### 4.5 Kanban Board: Dependencies and Failed Updates

**AI Tool:** ChatGPT

**Important questions:**

- How should the Kanban Board prevent a task from being moved to Done when its dependencies are unresolved?
- What should happen if a database update fails after a drag-and-drop operation?
- How can the application avoid displaying a status change that was not successfully saved?

**Problems encountered:**
A task should not be marked Done when its required dependencies are unresolved. Database failures also needed to be handled without leaving the application in an incorrect state.

**Solutions attempted:**

- Reused the existing task update logic and dependency validation.
- Tested moving a task with an unfinished prerequisite into the Done column.
- Simulated a failed database update by testing while offline.
- Checked that the original status remained unchanged when the update failed.
- Checked that an appropriate error notification was displayed.

**Outcome:**
Unresolved dependencies prevent the tested invalid status update. Failed database updates do not leave the task displaying an unsaved status change.

**Lesson learned:**
Business rules must be enforced during user interactions, not just in forms. Error handling is also important because a user interface should accurately reflect the result of a database operation.

### 4.6 Kanban Board: Keyboard Accessibility

**AI Tool:** ChatGPT

**Important questions:**

- How can keyboard users open a task card without accidentally starting a drag operation?
- How can the drag-and-drop interaction remain accessible through the keyboard?

**Problem encountered:**
The keyboard Enter and Space interactions for opening a task conflicted with the drag-and-drop keyboard controls.

**Solutions attempted:**

- Reviewed the interaction between the task card and the drag-and-drop controls.
- Separated the task card's main button from its dedicated drag handle.
- Tested opening the task dialog using Enter and Space.
- Tested keyboard dragging using the drag handle, arrow keys and confirmation.

**Outcome:**
The task card can be opened using the keyboard, while the separate drag handle supports keyboard drag-and-drop interaction.

**Lesson learned:**
Keyboard accessibility needs to be considered when designing interactive components. Separating controls with different purposes can prevent interaction conflicts.

### 4.7 Code Quality and Automated Testing

**AI Tool:** ChatGPT

**Important questions:**

- How can the project be checked for TypeScript errors and formatting problems?
- How should a testing environment be configured for React components?
- How can component interactions be tested without relying entirely on manual browser testing?

**Problems encountered:**
The project needed a consistent testing setup to support verification of individual components and their interactions.

**Solutions attempted:**

- Configured Vitest and jsdom.
- Installed React Testing Library, jest-dom and user-event.
- Created a basic test to verify the testing environment.
- Added Toast component tests covering notification rendering, accessibility role, close action, conditional action buttons and undo action.
- Ran TypeScript checks, production builds and formatting checks.

**Outcome:**
The initial automated testing setup was verified, with six initial tests passing. Additional automated tests can be added as development continues.

**Lesson learned:**
Testing should be performed throughout development rather than postponed until the end. TypeScript checks, production builds, formatting checks, automated tests and manual interaction tests each help identify different types of problems.

## 5. Verification and Testing

AI assistance was not treated as a replacement for independent testing.

The implementation was reviewed and verified through the following activities:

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
- Checking that changes were reflected in other relevant views.
- Refreshing the application to verify database persistence.
- Testing keyboard interactions and responsive layouts.

Testing results were reviewed before functionality was considered complete. Manual tests and automated tests were treated as separate verification activities.

## 6. Responsible Use of AI

The developer remained responsible for the implementation and verification of the project.

AI tools were used as learning and development assistants rather than replacements for independent problem-solving.

The following practices were followed:

- Review the requirement and understand the expected behaviour before implementation.
- Ask targeted questions and provide relevant code or error messages when seeking assistance.
- Review AI suggestions instead of accepting them without evaluation.
- Try suggested solutions and check whether they address the actual problem.
- Investigate alternative approaches and relevant documentation when necessary.
- Adapt code to fit the existing project structure and requirements.
- Test implemented functionality and relevant edge cases.
- Record important problems, solutions and lessons learned.

The developer is responsible for understanding, maintaining and explaining the final implementation, including code that was developed with AI assistance.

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
- AI assistance is most useful when combined with independent thinking, practical testing and a clear understanding of the implemented code.