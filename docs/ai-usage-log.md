# Advanced Task Management System — AI Usage Log

## 1. Purpose of AI Usage

AI tools were used as development assistants throughout the development of the Advanced Task Management System. They supported learning, implementation planning, understanding unfamiliar concepts, exploring technical decisions, debugging, code review and documentation.

This log records significant questions asked, problems encountered, solutions considered or attempted, verification performed and lessons learned. It focuses on interactions that influenced a development decision or helped resolve a technical problem, rather than recording every small question.

AI suggestions were not treated as automatically correct. Suggested approaches and code were reviewed, adapted to the project and tested before being accepted. Responsibility for the final implementation, technical decisions, integration, testing and understanding remained with the developer. Where AI supplied code or a substantial implementation suggestion, that assistance is acknowledged rather than described as entirely independent work.

## 2. AI Tools Used

| AI Tool        | Purpose                                                                                                                   |
| -------------- | ------------------------------------------------------------------------------------------------------------------------- |
| ChatGPT        | Programming guidance, code explanations, debugging, implementation planning, reviewing code and documentation assistance. |
| GitHub Copilot | Coding assistance and code suggestions within the editor.                                                                 |
| Claude         | Exploring coding approaches, understanding code and troubleshooting development problems.                                 |
| Google Gemini  | Research assistance, programming explanations and exploring possible solutions.                                           |

_Only tools actually used during development should remain listed in this section._

## 3. Development Activities

| Development Area           | How AI Tools Assisted                                                                                                  |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| React and TypeScript       | Explaining React components, hooks, state management, TypeScript types and component structure.                        |
| Supabase Integration       | Exploring authentication, database operations, Row Level Security (RLS), Storage and signed URL handling.              |
| Data Modelling             | Discussing relationships between projects, sections, tasks, subtasks, checklist items and user profiles.               |
| Task Management            | Exploring task creation, editing, duplication, archiving, restoration, deletion and task status updates.               |
| Kanban Board               | Understanding drag-and-drop implementation, item ordering, keyboard accessibility and responsive behaviour.            |
| List View and Saved Views  | Troubleshooting task tables, sorting, searching, filtering, grouping, pagination and saved view operations.            |
| Audit History              | Recording and displaying meaningful activity changes, including task and tag updates.                                  |
| Profile Picture Management | Implementing secure avatar storage, signed URL handling, image previews, cropping and application-wide avatar display. |
| UI and Styling             | Debugging CSS layout issues and improving consistency across light and dark themes.                                    |
| Testing and Build          | Understanding TypeScript/build errors, adding component tests and checking production builds and formatting.           |
| Documentation              | Preparing technical documentation and recording implementation decisions, assumptions and lessons learned.             |

## 4. Important Questions, Problems, Solutions Attempted and Lessons Learned

The entries below document significant AI-assisted development discussions. The questions are summarised rather than reproduced as full chat transcripts.

### 4.1 Data Modelling: Section Position and Task Deletion

- **Important questions asked:** Should a section's `position` field be required, and how should its initial value be assigned? Should deleting a task permanently remove its database record or preserve it?
- **Problem encountered:** The application needed a consistent way to order sections and a deletion approach that would not unnecessarily destroy task data.
- **Solutions explored and attempted:** ChatGPT explained the purpose of a position value and the difference between hard deletion and soft deletion. The task workflow was implemented using a `deleted_at` value so deleted tasks could be excluded from normal active-task queries while retaining the record for recovery where supported. Section ordering was handled through position values.
- **Verification:** The task deletion and Undo workflow was checked in the application, and section ordering was reviewed as part of the task-management implementation.
- **Lesson learned:** Database fields should represent a clear business purpose. Soft deletion is useful when users may need to recover records, while ordering fields need consistent values to keep the interface predictable.

### 4.2 Data Modelling: Parent Tasks and Nested Checklist Items

- **Important questions asked:** How should a task store its parent task, and how can checklist items support nested items?
- **Problem encountered:** Parent tasks and nested checklist items need to refer to records in the same table without creating an unrelated table for every nesting level.
- **Solutions explored and attempted:** ChatGPT explained self-referencing relationships, including a nullable `parent_task_id` for top-level tasks and a parent reference for child tasks. The same general database concept was discussed for checklist items through `parent_item_id`.
- **Verification:** The relationships were considered against the existing task and checklist data structures and their intended parent-child behaviour.
- **Lesson learned:** A self-referencing foreign key can represent hierarchical data. A nullable parent reference allows both top-level records and nested records to use the same table structure.

### 4.3 Kanban Board: Drag-and-Drop Implementation

- **Important questions asked:** How should drag-and-drop be implemented with the selected `@dnd-kit` packages, and how should task movement and ordering be handled?
- **Problem encountered:** The drag-and-drop implementation required the correct library API and needed to work with the board's task data, keyboard interaction and responsive layout.
- **Solutions explored and attempted:** ChatGPT helped investigate the `@dnd-kit` API and migration-related changes, task movement and ordering logic, keyboard accessibility and responsive styling. Suggested changes were reviewed and integrated with the existing board components and task API rather than treating the suggested code as automatically correct.
- **Verification:** The board interactions and task ordering were tested in the application, and the implementation was checked through the project's TypeScript/build workflow.
- **Lesson learned:** Library APIs can change between versions. It is important to check the installed package's API and verify drag-and-drop behaviour, including accessibility and data persistence, rather than relying only on an example written for another version.

### 4.4 React State Update Loop in the List Page

- **Important question asked:** Why was the List page producing a React "Maximum update depth exceeded" error?
- **Problem encountered:** An effect used to update the delete-menu position was repeatedly triggering state updates because `deleteMenuPosition` was included in the effect's dependency array.
- **Solutions explored and attempted:** The effect and its state updates were reviewed. The dependency that caused the effect to rerun after its own position update was removed, while retaining the dependencies needed for the effect to respond to relevant changes.
- **Verification:** The page was run again and the repeated React console error disappeared.
- **Lesson learned:** Effects should depend on values that genuinely determine when the effect needs to run. If an effect updates a state value that is also one of its dependencies, it can create a repeated update cycle.

### 4.5 Audit History: Recording Added and Removed Tags

- **Important questions asked:** How should the audit history describe tags added to or removed from a task without displaying raw arrays in the activity feed?
- **Problem encountered:** A task update can add tags, remove tags or do both, and the audit history needed to describe those changes clearly.
- **Solutions explored and attempted:** ChatGPT suggested recording the `tags_added` and `tags_removed` values as part of a single task update audit event, then formatting those values into readable descriptions in the audit history views. Raw tag-change fields were not intended to be displayed directly to users.
- **Verification:** The add-only, remove-only and combined-change cases were considered during testing, and the production build was run successfully. The build also displayed a bundle-size warning, which was separate from build success.
- **Lesson learned:** Audit records should capture the meaningful change, while the user interface should translate stored change details into clear descriptions. One logical update should not create confusing or duplicate activity entries.

### 4.6 Profile Pictures: Supabase Storage and Signed URLs

- **Important questions asked:** How can profile pictures be uploaded and displayed without changing the existing database schema? How should signed URLs be retrieved, refreshed and shared across application components?
- **Problem encountered:** The application needed private profile-picture storage, controlled access, consistent display for different users and a fallback for users without a picture.
- **Solutions explored and attempted:** ChatGPT helped explain private Supabase Storage buckets, the SELECT/INSERT/UPDATE/DELETE policies, file-size and MIME-type restrictions, signed URL expiry and shared avatar state. The implementation used the existing user IDs and a private `avatars` bucket rather than adding profile-picture database columns. Missing pictures continued to use initials and assigned avatar colours.
- **Verification:** Upload, replacement, removal, persistence, access behaviour, application-wide display and missing-picture fallbacks were tested as part of the completed profile-picture feature. Signed URL refresh and access restrictions were included in the feature verification.
- **Lesson learned:** Private file storage and signed URLs can provide controlled access to user images without storing image files directly in database rows. Shared state helps keep the same user's avatar consistent across different parts of the application, while fallbacks are necessary when an image is unavailable.

### 4.7 Profile Picture Cropping and Editing

- **Important questions asked:** How can users crop and reposition a selected profile picture, adjust zoom and edit the crop of a picture that has already been uploaded?
- **Problem encountered:** Selecting and previewing an image alone did not let users control which part of the image appeared in the circular avatar. Existing uploaded pictures also needed to be editable without immediately replacing the stored image.
- **Solutions explored and attempted:** ChatGPT explained the use of `react-easy-crop`, crop coordinates and canvas output. The implementation added drag-to-reposition and zoom controls, generated a cropped JPEG preview and kept the upload action separate from crop confirmation. The existing picture could also be loaded into the cropper and adjusted before the user chose to upload the result.
- **Verification:** The cropper was tested with a new selection and an existing uploaded picture. Repositioning, zooming, previewing, confirming the crop and uploading were checked. The production build completed successfully.
- **Lesson learned:** Image editing should separate the temporary preview from the persisted file. Confirming a crop should not silently upload it; users should remain in control of when the stored profile picture is replaced. Temporary object URLs also need to be released when they are no longer needed.

### 4.8 Production Build Warning

- **Important question asked:** Does a Vite warning about a JavaScript chunk exceeding 500 kB mean that the production build has failed?
- **Problem encountered:** The production build completed but reported that a generated chunk exceeded the default size warning threshold.
- **Solutions explored and attempted:** ChatGPT explained the difference between a warning and a build failure. The build output and generated bundle sizes were reviewed; the warning was not treated as a TypeScript or build error.
- **Verification:** `npm run build` completed successfully. The bundle-size warning remained visible and was not misreported as a failed build.
- **Lesson learned:** Build warnings and build errors are different. A successful build does not mean every performance concern has been resolved, so bundle-size warnings should be understood and considered separately from functional correctness.

### 4.9 Responsive Design and Accessibility Improvements

- **Important questions asked:** How should the application adapt to different screen sizes and orientations, including mobile phones, tablets and desktop screens? How can accessibility issues involving keyboard navigation, focus visibility, form labels, modal dialogs and interactive components be addressed without unnecessarily changing the existing interface?
- **Problems encountered:** Some application layouts and form dialogs needed adjustments on smaller screens and in landscape orientation. Certain interactive elements also required accessibility improvements, including properly associated form labels, keyboard focus management and preventing keyboard focus from escaping an open modal dialog.
- **Solutions explored and attempted:** ChatGPT helped investigate responsive CSS layouts, media queries, viewport behaviour, scrolling and component-specific styling. Accessibility discussions covered semantic HTML, accessible form labels, keyboard interaction, visible focus indicators and focus trapping in modal dialogs. Suggested changes were reviewed and adapted to the existing components and styling to preserve the application's established design and functionality.
- **Verification:** Responsive layouts were checked at different viewport sizes and orientations, including mobile landscape layouts and form dialogs. Keyboard navigation was tested, including Tab and Shift+Tab behaviour within the Task Dialog to confirm that focus remained inside the open dialog. Form-label accessibility warnings were also reviewed and addressed through appropriate semantic markup. Relevant changes were checked in the browser and through the project's TypeScript and production build workflow.
- **Lesson learned:** Responsive design involves more than reducing element sizes; layouts must also accommodate different screen orientations, content lengths and scrolling requirements. Accessibility should be considered alongside visual design, including semantic structure, keyboard navigation, focus management and clear form labels. Small, targeted improvements can make an existing interface more usable without requiring a complete redesign.

## 5. Verification and Testing

AI assistance was not treated as a replacement for testing. Suggested changes were checked against the existing project and verified through appropriate development checks.

Verification activities included:

- Reviewing suggested code and understanding its purpose before integration.
- Checking TypeScript diagnostics and running `npx tsc -b` where appropriate.
- Running the production build using `npm run build`.
- Running formatting checks using the project's Prettier scripts.
- Running the available Vitest and React Testing Library tests.
- Testing task creation, editing, duplication, archiving, restoration and deletion.
- Testing sorting, searching, filtering, grouping and saved view operations.
- Testing Kanban task movement and ordering.
- Testing audit-history descriptions for relevant task changes.
- Testing profile picture upload, crop, replacement, removal, persistence, display and fallback behaviour.
- Checking browser behaviour and console output when investigating UI problems.

A successful build or passing test suite was treated as evidence for the checks performed, not as proof that every possible scenario was covered.

## 6. Responsible Use of AI

The developer remained responsible for the project requirements, implementation decisions, integration, testing, debugging, documentation and final verification.

AI tools were used to explain concepts, identify possible causes of errors, compare implementation approaches and suggest code changes. Suggestions were reviewed and adapted to the existing project structure. When AI supplied code or a substantial implementation suggestion, the developer's work included evaluating the suggestion, integrating it, checking its behaviour and understanding how it fitted into the application.

The developer did not treat an AI response as official documentation or assume that generated code was correct. Relevant implementation details were checked against the project, compiler output, tests and library documentation where needed. Assumptions and unresolved limitations were to be recorded rather than presented as verified facts.

## 7. Lessons Learned

- Asking a specific question with the relevant code, error message and expected behaviour makes AI assistance more useful.
- Understanding the existing implementation before changing it reduces unnecessary modifications and regressions.
- Breaking a large feature into smaller implementation and verification steps makes development easier to manage.
- AI suggestions are possible solutions, not proof that a solution is correct; code must be reviewed and tested.
- Understanding database relationships and state ownership helps prevent inconsistent data and UI behaviour.
- React effects and state updates need carefully considered dependencies to avoid repeated rendering or update loops.
- Library versions and APIs should be checked before adopting code examples.
- Separating temporary previews from persisted data gives users more control and makes upload workflows safer.
- Meaningful audit descriptions should explain what changed instead of exposing internal data structures.
- A successful production build, passing tests and a clean browser experience provide different kinds of verification; none should be used as a substitute for the others.
- AI-assisted development still requires the developer to understand, explain, maintain and take responsibility for the final implementation.
