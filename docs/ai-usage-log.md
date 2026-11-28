# Advanced Task Management System — AI Usage Log

## Table of Contents

1. [Purpose of AI Usage](#1-purpose-of-ai-usage)
2. [AI Tools Used](#2-ai-tools-used)
3. [Development Activities](#3-development-activities)
4. [Important Questions Asked of ChatGPT, Problems Encountered, Solutions Attempted and Lessons Learned](#4-important-questions-asked-of-chatgpt-problems-encountered-solutions-attempted-and-lessons-learned)
   - [4.1 Data Modelling: Section Position and Task Deletion](#41-data-modelling-section-position-and-task-deletion)
   - [4.2 Data Modelling: Parent Tasks and Nested Checklist Items](#42-data-modelling-parent-tasks-and-nested-checklist-items)
   - [4.3 Kanban Board: Drag-and-Drop Implementation](#43-kanban-board-drag-and-drop-implementation)
   - [4.4 React State Update Loop in the List Page](#44-react-state-update-loop-in-the-list-page)
   - [4.5 Audit History: Recording Added and Removed Tags](#45-audit-history-recording-added-and-removed-tags)
   - [4.6 Profile Pictures: Supabase Storage and Signed URLs](#46-profile-pictures-supabase-storage-and-signed-urls)
   - [4.7 Profile Picture Cropping and Editing](#47-profile-picture-cropping-and-editing)
   - [4.8 Production Build Warning](#48-production-build-warning)
   - [4.9 Responsive Design and Accessibility Improvements](#49-responsive-design-and-accessibility-improvements)
5. [Responsible Use of AI](#5-responsible-use-of-ai)
6. [Lessons Learned](#6-lessons-learned)

---

## 1. Purpose of AI Usage

AI tools were used as development assistants throughout the development of the Advanced Task Management System. They supported learning, implementation planning, understanding unfamiliar concepts, exploring technical approaches, debugging, code review and documentation.

This log records important questions asked of ChatGPT, problems encountered, solutions attempted and lessons learned from significant AI-assisted development discussions. It focuses on interactions that influenced implementation decisions or helped address development problems rather than recording every small question.

AI suggestions were not treated as automatically correct. Suggested approaches and code were reviewed, adapted to the project and tested before being accepted. Responsibility for the final implementation, technical decisions and understanding remained with the developer.

## 2. AI Tools Used

| AI Tool        | Purpose                                                                                                                |
| -------------- | ---------------------------------------------------------------------------------------------------------------------- |
| ChatGPT        | Programming guidance, code explanations, debugging, implementation planning, code review and documentation assistance. |
| GitHub Copilot | Coding assistance and code suggestions within the editor.                                                              |
| Claude         | Exploring coding approaches, understanding code and troubleshooting development problems.                              |
| Google Gemini  | Research assistance.                                                                                                   |

_Only tools actually used during development should remain listed in this section._

## 3. Development Activities

| Development Area           | How AI Tools Assisted                                                                                       |
| -------------------------- | ----------------------------------------------------------------------------------------------------------- |
| React and TypeScript       | Explaining React components, hooks, state management, TypeScript types and component structure.             |
| Supabase Integration       | Exploring authentication, database operations, Row Level Security (RLS), Storage and signed URL handling.   |
| Data Modelling             | Discussing relationships between projects, sections, tasks, subtasks, checklist items and user profiles.    |
| Task Management            | Exploring task creation, editing, duplication, archiving, restoration, deletion and status updates.         |
| Kanban Board               | Understanding drag-and-drop implementation, task ordering, keyboard accessibility and responsive behaviour. |
| List View and Saved Views  | Troubleshooting task tables, sorting, searching, filtering, grouping, pagination and saved view operations. |
| Audit History              | Recording and displaying meaningful activity changes, including task and tag updates.                       |
| Profile Picture Management | Implementing avatar storage, image previews, cropping and application-wide avatar display.                  |
| UI and Styling             | Debugging CSS layout issues and improving consistency across light and dark themes.                         |
| Testing and Build          | Understanding TypeScript and build errors, writing component tests and resolving development issues.        |
| Documentation              | Preparing technical documentation and recording implementation decisions and lessons learned.               |

## 4. Important Questions Asked of ChatGPT, Problems Encountered, Solutions Attempted and Lessons Learned

The following entries summarize significant AI-assisted development discussions and their contributions to the project.

### 4.1 Data Modelling: Section Position and Task Deletion

- **Important questions asked of ChatGPT:** Should a section's `position` field be required, and how should its initial value be assigned? Should deleting a task permanently remove its database record or preserve it?
- **Problems encountered:** The application needed a consistent way to order sections and a deletion approach that would not unnecessarily destroy task data.
- **Solutions attempted:** ChatGPT explained position values and the differences between hard deletion and soft deletion. The task workflow used a `deleted_at` value so deleted tasks could be excluded from normal active-task queries while retaining records for recovery where supported. Section ordering was handled through position values.
- **Lessons learned:** Database fields should represent a clear business purpose. Soft deletion is useful when records may need to be recovered, while ordering fields help maintain a predictable interface.

### 4.2 Data Modelling: Parent Tasks and Nested Checklist Items

- **Important questions asked of ChatGPT:** How should a task store its parent task, and how can checklist items support nested items?
- **Problems encountered:** Parent tasks and nested checklist items needed to represent hierarchical relationships without creating a separate table for every nesting level.
- **Solutions attempted:** ChatGPT explained self-referencing relationships, including a nullable `parent_task_id` for top-level tasks and a parent reference for child tasks. The same database concept was discussed for checklist items through `parent_item_id`.
- **Lessons learned:** Self-referencing foreign keys can represent hierarchical data. Nullable parent references allow top-level and nested records to use the same table structure.

### 4.3 Kanban Board: Drag-and-Drop Implementation

- **Important questions asked of ChatGPT:** How should drag-and-drop be implemented using the selected `@dnd-kit` packages, and how should task movement and ordering be handled?
- **Problems encountered:** The implementation needed to use the correct library API while supporting task movement, keyboard interaction and responsive layouts.
- **Solutions attempted:** ChatGPT helped explore the `@dnd-kit` API, migration-related changes, task movement and ordering logic, keyboard accessibility and responsive styling. Suggested changes were adapted to the existing board components and task API.
- **Lessons learned:** Library APIs can change between versions. It is important to check the installed package's API and consider keyboard accessibility and data persistence rather than relying entirely on examples written for other versions.

### 4.4 React State Update Loop in the List Page

- **Important questions asked of ChatGPT:** Why was the List page producing a React "Maximum update depth exceeded" error?
- **Problems encountered:** An effect used to update the delete-menu position repeatedly triggered state updates because `deleteMenuPosition` was included in the effect's dependency array.
- **Solutions attempted:** ChatGPT helped identify the effect dependency causing repeated execution. The dependency was adjusted while retaining the values needed for the effect to respond to relevant changes.
- **Lessons learned:** React effects need carefully considered dependencies. Updating a state value that also triggers the same effect can create an unintended update loop.

### 4.5 Audit History: Recording Added and Removed Tags

- **Important questions asked of ChatGPT:** How should audit history describe tags added to or removed from a task without displaying raw arrays in the activity feed?
- **Problems encountered:** Task updates could add tags, remove tags or perform both actions, and the audit history needed to describe these changes clearly.
- **Solutions attempted:** ChatGPT suggested recording `tags_added` and `tags_removed` as part of a task update audit event, then formatting the changes into readable descriptions in the audit history views.
- **Lessons learned:** Audit records should capture meaningful changes, while the interface should translate stored details into understandable descriptions instead of exposing internal data structures.

### 4.6 Profile Pictures: Supabase Storage and Signed URLs

- **Important questions asked of ChatGPT:** How can profile pictures be uploaded and displayed without changing the existing database schema? How should signed URLs be retrieved, refreshed and shared across application components?
- **Problems encountered:** The application needed private profile-picture storage, controlled access, consistent avatar display and a fallback for users without pictures.
- **Solutions attempted:** ChatGPT helped explain private Supabase Storage buckets, access policies, file-size and MIME-type restrictions, signed URL expiry and shared avatar state. The implementation used existing user IDs and a private `avatars` bucket rather than adding profile-picture database columns. Missing pictures continued to use initials and assigned avatar colours.
- **Lessons learned:** Private file storage and signed URLs provide controlled access to user images without storing image files directly in database rows. Shared state also helps maintain consistent avatar displays throughout the application.

### 4.7 Profile Picture Cropping and Editing

- **Important questions asked of ChatGPT:** How can users crop and reposition a selected profile picture, adjust zoom and edit the crop of a picture that has already been uploaded?
- **Problems encountered:** Selecting and previewing an image alone did not let users control which part appeared in the circular avatar. Existing uploaded pictures also needed to be editable without immediately replacing the stored image.
- **Solutions attempted:** ChatGPT explained the use of `react-easy-crop`, crop coordinates and canvas output. The implementation added drag-to-reposition and zoom controls, generated a cropped JPEG preview and kept the upload action separate from crop confirmation. Existing pictures could also be loaded into the cropper and adjusted before the user chose to upload the result.
- **Lessons learned:** Image editing should separate temporary previews from persisted files. Confirming a crop should not silently upload it; users should remain in control of when their stored profile picture is replaced. Temporary object URLs also need to be released when they are no longer needed.

### 4.8 Production Build Warning

- **Important questions asked of ChatGPT:** Does a Vite warning about a JavaScript chunk exceeding 500 kB mean the production build has failed?
- **Problems encountered:** The production build completed but reported that a generated chunk exceeded the default bundle-size warning threshold.
- **Solutions attempted:** ChatGPT explained the difference between a warning and a build failure. The build output and generated bundle sizes were reviewed, and the warning was treated separately from TypeScript or build errors.
- **Lessons learned:** Build warnings and errors are different. A successful build does not mean every performance concern has been resolved, so bundle-size warnings should be understood and considered separately from functional correctness.

### 4.9 Responsive Design and Accessibility Improvements

- **Important questions asked of ChatGPT:** How should the application adapt to different screen sizes and orientations? How can keyboard navigation, focus visibility, form labels and modal-dialog accessibility be improved without unnecessarily changing the existing interface?
- **Problems encountered:** Some layouts and dialogs needed adjustments for smaller screens and landscape orientation. Interactive elements also needed improvements to keyboard navigation, accessible labels and focus management.
- **Solutions attempted:** ChatGPT helped explore responsive CSS layouts, media queries, viewport behaviour, scrolling and component-specific styling. Accessibility discussions covered semantic HTML, accessible form labels, visible focus indicators, keyboard interaction and focus trapping in modal dialogs. Suggested changes were adapted to the existing components and styling.
- **Lessons learned:** Responsive design involves more than reducing element sizes; layouts must accommodate different screen orientations, content lengths and scrolling requirements. Accessibility should also be considered alongside visual design, including semantic structure, keyboard navigation and focus management.

## 5. Responsible Use of AI

The developer remained responsible for the project requirements, implementation decisions, integration, testing, debugging and final documentation.

AI tools were used to explain concepts, identify possible causes of errors, compare implementation approaches and suggest code changes. Suggestions were reviewed and adapted to the existing project structure. Where AI provided code or substantial implementation suggestions, the developer was responsible for understanding how the changes worked and how they fitted into the application.

AI responses were not treated as official documentation or assumed to be correct. Relevant implementation details were considered against the existing code, compiler output, tests and library documentation where appropriate.

## 6. Lessons Learned

- Asking specific questions with relevant code, error messages and expected behaviour makes AI assistance more useful.
- Understanding the existing implementation before making changes helps reduce unnecessary modifications.
- Breaking large features into smaller development steps makes implementation easier to manage.
- AI suggestions are possible solutions, not guaranteed answers; code should be reviewed and understood before being adopted.
- Understanding database relationships and state ownership helps prevent inconsistent data and interface behaviour.
- React effects and state updates require carefully considered dependencies to avoid repeated rendering or update loops.
- Library versions and APIs should be checked before adopting code examples.
- Separating temporary previews from persisted data gives users more control over image-editing workflows.
- Meaningful audit descriptions should explain what changed instead of exposing internal data structures.
- Responsive design and accessibility need to be considered throughout development rather than treated only as final visual adjustments.
- AI-assisted development still requires the developer to understand, explain, maintain and take responsibility for the final implementation.
