# Advanced Task Management System — Data Model Design & Application Architecture

# Table of Contents

- [Data Model Design](#data-model-design)
  - [1. Tasks Entity](#1-tasks-entity)
    - [1.1 Fields and Decisions](#11-fields-and-decisions)
    - [1.2 Additional Field Notes](#12-additional-field-notes)
    - [1.3 Decisions Made](#13-decisions-made)
    - [1.4 Decisions Still to Investigate](#14-decisions-still-to-investigate)
  - [2. Projects Entity](#2-projects-entity)
    - [2.1 Fields and Decisions](#21-fields-and-decisions)
    - [2.2 Decisions Made](#22-decisions-made)
    - [2.3 Decisions Still to Investigate](#23-decisions-still-to-investigate)
  - [3. Sections Entity](#3-sections-entity)
    - [3.1 Fields and Decisions](#31-fields-and-decisions)
  - [4. Users Entity](#4-users-entity)
    - [4.1 Fields and Decisions](#41-fields-and-decisions)
    - [4.2 Additional Field Notes](#42-additional-field-notes)
    - [4.3 Decisions Made](#43-decisions-made)
  - [5. Teams Entity](#5-teams-entity)
    - [5.1 Fields and Decisions](#51-fields-and-decisions)
    - [5.2 Additional Field Notes](#52-additional-field-notes)
    - [5.3 Decisions Made](#53-decisions-made)
  - [6. Team_Members Entity](#6-team_members-entity)
    - [6.1 Fields and Decisions](#61-fields-and-decisions)
    - [6.2 Additional Field Notes](#62-additional-field-notes)
    - [6.3 Decisions Made](#63-decisions-made)
  - [7. Checklist_Items Entity](#7-checklist_items-entity)
    - [7.1 Fields and Decisions](#71-fields-and-decisions)
    - [7.2 Additional Field Notes](#72-additional-field-notes)
    - [7.3 Decisions Made](#73-decisions-made)
    - [7.4 Decisions Still to Investigate](#74-decisions-still-to-investigate)
  - [8. Tags Entity](#8-tags-entity)
    - [8.1 Fields and Decisions](#81-fields-and-decisions)
    - [8.2 Additional Field Notes](#82-additional-field-notes)
    - [8.3 Decisions Made](#83-decisions-made)
  - [9. Task_Tags Entity](#9-task_tags-entity)
    - [9.1 Foreign Keys and Primary Key](#91-foreign-keys-fk)
    - [9.2 Additional Field Notes](#92-additional-field-notes)
    - [9.3 Decisions Made](#93-decisions-made)
  - [10. Task_Dependencies Entity](#10-task_dependencies-entity)
    - [10.1 Fields and Decisions](#101-fields-and-decisions)
    - [10.2 Additional Field Notes](#102-additional-field-notes)
    - [10.3 Decisions Still to Investigate](#103-decisions-still-to-investigate)
  - [11. Comments Entity](#11-comments-entity)
    - [11.1 Fields and Decisions](#111-fields-and-decisions)
    - [11.2 Additional Field Notes](#112-additional-field-notes)
    - [11.3 Decisions Made](#113-decisions-made)
    - [11.4 Decisions Still to Investigate](#114-decisions-still-to-investigate)
  - [12. Audit_Logs Entity](#12-audit_logs-entity)
    - [12.1 Fields and Decisions](#121-fields-and-decisions)
    - [12.2 Additional Field Notes](#122-additional-field-notes)
    - [12.3 Decisions Made](#123-decisions-made)
  - [13. Notifications Entity](#13-notifications-entity)
    - [13.1 Fields and Decisions](#131-fields-and-decisions)
    - [13.2 Additional Field Notes](#132-additional-field-notes)
    - [13.3 Decisions Made](#133-decisions-made)
  - [14. Saved_Views Entity](#14-saved_views-entity)
    - [14.1 Fields and Decisions](#141-fields-and-decisions)
    - [14.2 Additional Field Notes](#142-additional-field-notes)
    - [14.3 Decisions Still to Investigate](#143-decisions-still-to-investigate)
    - [14.4 Short Example](#144-short-example)

- [DATABASE DESIGN](#database-design)
  - [1. Purpose](#1-purpose)
  - [2. ERD](#2-erd)
  - [3. Main Relationships](#3-main-relationships)
  - [4. Data Integrity Rules](#4-data-integrity-rules)
  - [5. Design Decisions and Assumptions](#5-design-decisions-and-assumptions)
  - [6. Deletion Policy](#6-deletion-policy)
  - [7. Status](#7-status)
  - [8. Entity Relationship Diagram](#8-entity-relationship-diagram)

- [Application Architecture](#application-architecture)
  - [1. Frontend](#1-frontend)
    - [1.1 Clear Component Architecture](#11-clear-component-architecture)
    - [1.2 Libraries](#12-libraries)
  - [2. Backend & Database](#2-backend--database)
  - [3. Folder Structure](#3-folder-structure)
  - [4. Application Architecture with Explanation](#4-application-architecture-with-explanation)
    - [a. The diagram of OVERALL APPLICATION ARCHITECTURE](#a-the-diagram-of-overall-application-architecture)
    - [b. Explanation](#b-explanation)

# Data Model Design

## 1. Tasks Entity

The `tasks` entity stores information about tasks and subtasks in the Advanced Task Management System.

### 1.1 Fields and Decisions

#### Primary Key (PK)

- **`id`**
  - **Decision:** Required.
  - **Reason:** Every task needs a unique identifier.

#### Foreign Keys (FK)

- **`project_id`**
  - **Decision:** Include; nullable / optional.
  - **Reason:** Associates a task with a project when one is selected. A `NULL` value allows a standalone task to exist without belonging to a project.
- **`section_id`**
  - **Decision:** Include; nullable / optional.
  - **Reason:** Associates a task with a section. A `NULL` value allows a task to exist without being assigned to a section.
- **`parent_task_id`**
  - **Decision:** Include; nullable / optional.
  - **Reason:** Supports subtasks. `NULL` means the task has no parent.
- **`assignee_id`**
  - **Decision:** Include as an optional foreign key referencing `users.id`.
  - **Reason:**
    - Identifies the user assigned to the task.
    - A `NULL` value means the task is currently unassigned.
- **`created_by`**
  - **Decision:** Required.
  - **Reason:**
    - Identifies the user who created the task.
    - Supports task ownership and access-control checks, including for standalone tasks.

#### Attributes

- **`title`**
  - **Decision:** Required.
  - **Reason:** Every task needs a title.
- **`description`**
  - **Decision:** Include; value optional.
  - **Reason:** Tasks can have descriptions, but a description is not mandatory.
- **`status`**
  - **Decision:** Required.
  - **Reason:** Indicates the current stage of a task.
  - **Possible values:** `Backlog`, `To Do`, `In Progress`, `In Review`, `Done`.
- **`priority`**
  - **Decision:** Required.
  - **Reason:** Indicates the importance or urgency of a task.
  - **Possible values:** `Low`, `Medium`, `High`, `Urgent`.
- **`start_date`**
  - **Decision:** Include; value optional.
  - **Reason:** Records the scheduled start date when one is provided.
- **`due_date`**
  - **Decision:** Include; value optional.
  - **Reason:** Records the task deadline. Not every task necessarily needs a deadline.
- **`recurrence`**
  - **Decision:** Recurrence rules are supported by application logic; persistent recurrence storage is not treated as a confirmed database field.
  - **Reason:** Recurrence calculations and recurrence data storage are separate concerns. A dedicated database representation would be needed if recurring task schedules are to be persisted.
- **`created_at`**
  - **Decision:** Required.
  - **Reason:** Records when the task was created. The system can assign this automatically.
- **`updated_at`**
  - **Decision:** Required.
  - **Reason:** Records when the task was last updated. The system should maintain this automatically.
- **`archived_at`**
  - **Decision:** Include; nullable / optional.
  - **Reason:** Records when a task is archived without permanently deleting it. A `NULL` value means the task is not archived.

### 1.2 Additional Field Notes

#### `parent_task_id`

- References `tasks.id` in the same entity.
- Allows `NULL` for a task that has no parent.
- A task must not be its own parent.

#### Task and Subtask Relationship

- The `tasks` entity represents both main tasks and subtasks.
- The `parent_task_id` field references `tasks.id` within the same entity.
- A `NULL` value indicates that the task has no parent.
- A non-`NULL` value identifies the parent task.
- This relationship allows a task to have multiple subtasks without requiring a separate `subtasks` entity.
- A task must not be its own parent. The application should also prevent invalid parent-child relationships.

#### `status`

The task status indicates the current stage of a task:

- Backlog
- To Do
- In Progress
- In Review
- Done

#### `priority`

The task priority indicates the importance or urgency of a task:

- Low
- Medium
- High
- Urgent

#### `archived_at`

- A `NULL` value indicates that the task is active.
- A non-`NULL` value records when the task was archived.
- Archived tasks remain stored and can be restored.

### 1.3 Decisions Made

- Tasks can exist without belonging to a project.
- Tasks can exist without being assigned to a section.
- Tasks can remain unassigned.
- Start dates are optional.
- Tasks can be archived without being permanently deleted.
- An archived task remains stored and can be restored.
- The `parent_task_id` field supports the task and subtask relationship.

### 1.4 Decisions Still to Investigate

- Whether recurring task schedules should be persisted in a dedicated database field or a separate recurrence structure.
- How recurring task instances should be generated and updated.
- Whether any additional restrictions are required for deeper task hierarchies.

## 2. Projects Entity

The `projects` entity stores information about projects in the Advanced Task Management System.

### 2.1 Fields and Decisions

#### Primary key (PK)

- **`id`**
  - **Decision:** Required.
  - **Reason:** Every project needs a unique identifier.

#### Foreign key (FK)

- **`owner_id`**
  - **Decision:** Required.
  - **Reason:** Identifies the user who owns the project.
- **`team_id`**
  - **Decision:** Include; nullable / optional.
  - **Reason:** Associates a project with a team when it is a shared team project. A `NULL` value allows a personal project that is not associated with a team.

#### Attributes

- **`name`**
  - **Decision:** Required.
  - **Reason:** Every project needs a name.
- **`description`**
  - **Decision:** Include; value optional.
  - **Reason:** Provides additional information about a project when needed.
- **`color`**
  - **Decision:** Include; use gray as the default value.
  - **Reason:** Allows users to customize a project's color. The system uses gray when no other color is selected.
- **`start_date`**
  - **Decision:** Include; value optional.
  - **Reason:** Records the planned start date of a project when provided.
- **`end_date`**
  - **Decision:** Include; value optional.
  - **Reason:** Records the planned end date or target completion date of a project. It does not automatically indicate that the project is completed.
- **`archived_at`**
  - **Decision:** Include; nullable / optional.
  - **Reason:** Records when a project is archived without permanently deleting it.

### 2.2 Decisions Made

- Use `archived_at` to record when a project is archived.
- An `archived_at` value of `NULL` means the project is not archived.
- A non-`NULL` value means the project has been archived.
- Archiving a project must preserve its historical data.
- Archived projects should remain accessible through an appropriate archived-project view or filter.
- A project can be personal or associated with a team through the optional `team_id` field.
- Project ownership is identified through `owner_id`.

### 2.3 Decisions Still to Investigate

- How project progress will be calculated and displayed using task completion information.
- What should happen to related records if a project is permanently deleted.

## 3. Sections Entity

The `sections` entity stores the sections used to organize tasks within each project.

### 3.1 Fields and Decisions

#### Primary key (PK)

- **`id`**
  - **Decision:** Required.
  - **Reason:** Every section needs a unique identifier.

#### Foreign key (FK)

- **`project_id`**
  - **Decision:** Required.
  - **Reason:** Every section belongs to a specific project. This relationship allows sections to be organized within their respective projects.

#### Attributes

- **`name`**
  - **Decision:** Required.
  - **Reason:** Every section needs a name so users can identify it.
- **`position`**
  - **Decision:** Required.
  - **Reason:** Determines the display order of sections within a project. The system can assign this value automatically when a section is created or reordered.

### 3.2 Additional Field Notes

- Sections are associated with a project through `project_id`.
- A project can contain multiple sections.
- The application supports a maximum of eight sections per project.
- Tasks can be associated with a section through `tasks.section_id`.
- A task can exist without a section.

## 4. Users Entity

The `users` entity stores application-specific information about users in the Advanced Task Management System.

### 4.1 Fields and Decisions

#### Primary key (PK)

- **`id`**
  - **Decision:** Required.
  - **Reason:** Every user needs a unique identifier. The ID corresponds to the authenticated user's ID.

#### Attributes

- **`name`**
  - **Decision:** Required.
  - **Reason:** Each user needs a display name so they can be identified within the application.
- **`email`**
  - **Decision:** Required.
  - **Reason:** Each user needs an email address for identification. Email addresses should be unique if they are used to identify users.
- **`theme`**
  - **Decision:** Include; required, with a default value.
  - **Reason:** Stores the user's preferred light or dark theme.
  - **Possible values:** `Light`, `Dark`

### 4.2 Additional Field Notes

#### `theme`

The theme indicates the user's interface preference:

- Light
- Dark

The application should apply the saved preference when displaying the interface.

### 4.3 Decisions Made

- Use Supabase Auth for account creation, sign-in and authentication.
- Store application-specific information, such as display name and theme, in the `users` table.
- Link the application user's ID to the corresponding authenticated user's ID.
- Reference `users.id` from `tasks.assignee_id`.
- Use unique email addresses for user accounts, subject to the chosen Supabase Auth and database setup.

## 5. Teams Entity

The `teams` entity stores teams that users can create and manage within the application.

### 5.1 Fields and Decisions

#### Primary Key (PK)

- **`id`**
  - **Decision:** Required.
  - **Reason:** Every team needs a unique identifier.

#### Foreign key (FK)

- **`created_by`**
  - **Decision:** Required.
  - **Reason:** Identifies the user who created the team and supports creator-based access control.

#### Attributes

- **`name`**
  - **Decision:** Required.
  - **Reason:** Each team needs a name so users can identify it.
- **`description`**
  - **Decision:** Include; value optional.
  - **Reason:** Provides additional information about a team when needed.
- **`created_at`**
  - **Decision:** Required; automatically assigned.
  - **Reason:** Records when the team was created.
- **`deleted_at`**
  - **Decision:** Include; value optional and automatically assigned when a team is soft-deleted.
  - **Reason:** Records when the team was deleted while keeping the team record available for recovery, auditing and historical tracking.

### 5.2 Additional Field Notes

- A team can have multiple members.
- Team members are existing users stored in the `users` entity.
- The relationship between teams and users is managed through the `team_members` entity.
- Team membership does not assign a task to an entire team. Tasks continue to be assigned to individual users through `tasks.assignee_id`.
- A `NULL` value in `deleted_at` indicates that the team is active. A non-`NULL` value indicates that the team has been soft-deleted.
- Soft-deleting a team updates `deleted_at` instead of permanently removing the team record.
- When a team is soft-deleted, its associated `team_members` records are retained. Restoring the team makes its previous membership available again.
- Permanently deleting a team removes its associated membership records through the foreign-key cascade. This is separate from soft deletion.
- Deleting a team never deletes the users who belonged to it.

### 5.3 Decisions Made

- Teams can be created, viewed, updated and soft-deleted.
- Existing users can be added to and removed from teams.
- Team membership can be managed by the team creator.
- Soft-deleting a team retains its membership records so they remain available if the team is restored.
- Permanently deleting a team removes its membership records but does not delete the users who belonged to it.

## 6. Team_Members Entity

The `team_members` entity connects teams with existing users and records which users belong to each team.

### 6.1 Fields and Decisions

#### Foreign Keys (FK)

- **`team_id`**
  - **Decision:** Required; references `teams.id`.
  - **Reason:** Identifies the team to which the user belongs.
- **`user_id`**
  - **Decision:** Required; references `users.id`.
  - **Reason:** Identifies the existing user who is a member of the team.

#### Primary Key (PK)

- **`team_id` + `user_id`**
  - **Decision:** Use both fields as a composite primary key.
  - **Reason:** Prevents the same user from being added to the same team more than once.

### 6.2 Additional Field Notes

- A team can have multiple users.
- A user can be associated with teams through separate membership records.
- Soft-deleting a team does not remove its associated `team_members` records.
- Retaining membership records allows the previous team membership to remain available if the team is restored.
- Permanently deleting a team removes its associated `team_members` records through `ON DELETE CASCADE`.
- Removing a member deletes only the membership record; it does not delete the user.
- Permanently deleting a user removes their associated membership records through `ON DELETE CASCADE`.

### 6.3 Decisions Made

- Use `team_id` and `user_id` as the composite primary key.
- Use cascading deletion for membership records when a team or user is permanently deleted.
- Team membership is separate from task assignment. The task's `assignee_id` continues to reference one individual user.
- Team management permissions are enforced through the application's access-control rules and database policies.

## 7. Checklist_Items Entity

The `checklist_items` entity stores checklist items associated with tasks and supports nested checklist structures.

### 7.1 Fields and Decisions

#### Primary key (PK)

- **`id`**
  - **Decision:** Required.
  - **Reason:** Every checklist item needs a unique identifier.

#### Foreign keys (FK)

- **`task_id`**
  - **Decision:** Required.
  - **Reason:** Each checklist item belongs to one task. The task may be a main task or a subtask, both of which are stored in the tasks entity.
- **`parent_item_id`**
  - **Decision:** Include; nullable, referencing `checklist_items.id` within the same entity.
  - **Reason:**
    - Allows checklist items to have nested child items.
    - `NULL` indicates a top-level checklist item.
    - A non-`NULL` value identifies the parent checklist item.
  - **Constraints:**
    - The parent must exist, an item cannot be its own parent and parent-child relationships must not create circular chains.
    - Parent and child items should belong to the same task.

#### Attributes

- **`text`**
  - **Decision:** Required.
  - **Reason:** Every checklist item needs text describing the item.
  - **Constraint:** Empty or whitespace-only text is not allowed.
- **`is_completed`**
  - **Decision:** Include; default value `false`.
  - **Reason:** Records whether the checklist item has been completed. New items are incomplete until marked as completed.
- **`position`**
  - **Decision:** Required.
  - **Reason:** Determines the display order of checklist items among items belonging to the same parent or task. The application can assign this value automatically when items are created or reordered.

### 7.2 Additional Field Notes

- Nested checklist items are supported through the `parent_item_id` self-referencing foreign key.
- A checklist item may have zero or more child checklist items.
- Top-level checklist items have `parent_item_id = NULL`.
- Checklist items are displayed according to position, with lower values appearing first.
- The application must prevent circular parent-child relationships.
- Task completion percentage may use checklist completion information, depending on the completion calculation adopted by the application.
- Task subtasks are represented separately through `tasks.parent_task_id`. They should not be confused with checklist items stored in the `checklist_items` entity.

### 7.3 Decisions Made

- A parent checklist item with child items is considered complete only when all its child items are complete.
  - **Reason:** This keeps the parent's completion state consistent with its nested items.
  - **Implementation note:** When a parent has child items, its completion state must be determined by the completion state of all its children. The application must keep the stored `is_completed` value consistent with this rule or calculate the value when displaying the item.
  - **Parent without children:** A checklist item without child items can be marked complete directly.
- Deleting a parent checklist item also deletes its nested child items.
- The deletion behavior must be enforced and tested so that no orphaned checklist items remain.

### 7.4 Decisions Still to Investigate

- Whether there is a maximum nesting depth.
- Whether checklist completion should contribute to the overall task completion percentage in every task view.

## 8. Tags Entity

The `tags` entity stores labels that users can apply to tasks to categorize and organize them.

### 8.1 Fields and Decisions

#### Primary Key (PK)

- **`id`**
  - **Decision:** Required.
  - **Reason:** Every tag needs a unique identifier.

#### Attributes

- **`name`**
  - **Decision:** Required.
  - **Reason:** Every tag needs a name so users can identify and apply it to tasks.
  - **Constraint:** Tag names should not be empty or contain only whitespace.
- **`color`**
  - **Decision:** Include; required, use `gray` as a default value.
  - **Reason:** Allows tags to be distinguished visually in the application.
  - **Possible values:** A predefined set of colors or valid color codes, depending on the implementation.

### 8.2 Additional Field Notes

- A tag can be associated with multiple tasks.
- A task can have multiple tags.
- The relationship between tasks and tags is many-to-many.
- A separate `task_tags` entity connects tasks and tags.
- The `task_tags` entity contains `task_id` and `tag_id` as foreign keys referencing `tasks.id` and `tags.id`, respectively.
- The combination of `task_id` and `tag_id` is unique to prevent the same tag from being assigned to the same task more than once.
- Tag colors should be validated to ensure that only supported color values are stored.

### 8.3 Decisions Made

- Tag names can be unique across the application.
- Delete the related `task_tags` rows when a tag is deleted, while keeping the tasks themselves.
- Users are allowed to customize tag colors.
- Tags can be shared across projects.

## 9. Task_Tags Entity

The `task_tags` entity connects tasks and tags.

### 9.1 Foreign Keys and Primary Key

#### Foreign Keys (FK)

- **`task_id`**
  - **Decision:** Required; references `tasks.id`.
  - **Reason:** Identifies the task associated with the tag.
- **`tag_id`**
  - **Decision:** Required; references `tags.id`.
  - **Reason:** Identifies the tag assigned to the task.

#### Primary Key (PK)

- **`task_id` + `tag_id`**
  - **Decision:** Use both fields as a composite primary key.
  - **Reason:** Prevents the same tag from being assigned to the same task more than once.

### 9.2 Additional Field Notes

- A task can have multiple tags and a tag can belong to multiple tasks.
- Deleting a task or tag should remove its associated `task_tags` records.
- **Why a separate entity?**
  - A single `task_id` in tags would not support tags being shared across multiple tasks cleanly.
- **Why a composite primary key?**
  - The combination of `task_id` and `tag_id` uniquely identifies each task-tag association.

### 9.3 Decisions Made

- When a task or tag is deleted, remove its associated `task_tags` records.
- Deleting a task-tag association must not delete the task or tag itself.

## 10. Task_Dependencies Entity

The `task_dependencies` entity records relationships between tasks that depend on one another.

### 10.1 Fields and Decisions

#### Primary Key (PK)

- **`id`**
  - **Decision:** Required.
  - **Reason:** Gives each dependency relationship a unique identifier.

#### Foreign Keys (FK)

- **`task_id`**
  - **Decision:** Required; references `tasks.id`.
  - **Reason:** Identifies the task that depends on another task.
- **`depends_on_task_id`**
  - **Decision:** Required; references `tasks.id`.
  - **Reason:** Identifies the task that must be addressed first.
- Meaning of these 2 FKs (Example):
  - Task A depends on Task B.
  - Task B must be completed before Task A can be completed.

### 10.2 Additional Field Notes

- Both foreign keys reference the `tasks` entity.
- A task may depend on multiple tasks.
- A task must not depend on itself.
- Circular dependencies must be prevented.
- The combination of `task_id` and `depends_on_task_id` must be unique.
- Dependency validation is handled by application logic to prevent invalid and circular relationships.
- **Why two foreign keys?**
  - Both records are tasks, but they have different roles: one depends on the other.
- **Why prevent circular dependencies?**
  - If Task A depends on Task B and Task B depends on Task A, neither can be completed first.

### 10.3 Decisions Still to Investigate

- Whether dependency completion restrictions should apply to every task status transition or only when a task is marked as `Done`.
- How dependency relationships should be presented when a related task is deleted.

## 11. Comments Entity

The `comments` entity stores comments added to tasks.

### 11.1 Fields and Decisions

#### Primary Key (PK)

- **`id`**
  - **Decision:** Required.
  - **Reason:** Every comment needs a unique identifier.

#### Foreign Keys (FK)

- **`task_id`**
  - **Decision:** Required; references `tasks.id`.
  - **Reason:** Identifies the task that the comment belongs to.
- **`user_id`**
  - **Decision:** Required; references `users.id`.
  - **Reason:** Identifies the user who wrote the comment.

#### Attributes

- **`text`**
  - **Decision:** Required.
  - **Reason:** Stores the comment text.
- **`created_at`**
  - **Decision:** Required.
  - **Reason:** Records when the comment was created.
- **`updated_at`**
  - **Decision:** Include; nullable.
  - **Reason:** Records the last edit time if the comment is edited.

### 11.2 Additional Field Notes

- Each comment belongs to one task.
- Each comment is written by one user.
- A task can have multiple comments.
- A user can write multiple comments.
- Users are allowed to edit or delete their comments, subject to the application's access-control rules.
- When a task is deleted, its associated comments are also deleted according to the task deletion policy.

### 11.3 Decisions Made

- Comments are associated with tasks through `task_id`.
- The author of a comment is identified through `user_id`.
- Users can manage their own comments.
- Deleting a task removes its associated comments.

### 11.4 Decisions Still to Investigate

- Whether deleted comments need to be retained separately for activity history or permanently removed from the comments table.

## 12. Audit_Logs Entity

The `audit_logs` entity records important changes made within the task management system. It allows users to inspect who performed an action, which record was affected, what happened and when the change occurred.

### 12.1 Fields and Decisions

#### Primary Key (PK)

- **`id`**
  - **Decision:** Required.
  - **Reason:** Gives each audit log entry a unique identifier.

#### Foreign Keys (FK)

- **`user_id`**
  - **Decision:** Identifies the user who performed the action through `users.id`.
  - **Reason:** Associates an audit entry with the user responsible for the change.
  - **Additional note:** User accounts are deactivated rather than permanently deleted so their identities can remain available in audit history.

#### Attributes

- **`entity`**
  - **Decision:** Required.
  - **Reason:** Identifies the type of record affected, such as a task or project.
  - **Possible values:** `projects`, `sections`, `tasks`, `checklist_items`, `tags`, `comments`.
  - **Additional note:** Changes to task dependencies and tag assignments can also be recorded against the affected task.
- **`entity_id`**
  - **Decision:** Required.
  - **Reason:** Identifies the specific record that was affected.
  - **Additional notes:**
    - This is a regular attribute rather than a conventional foreign key because it can identify records from different tables.
    - The affected record's ID can remain in the audit log after that record is deleted.
- **`action`**
  - **Decision:** Required.
  - **Reason:** Records the type of action performed.
  - **Possible values:** `create`, `update`, `duplicate`, `archive`, `restore`, `delete`
- **`changes`**
  - **Decision:** Include.
  - **Reason:** Stores details of the changes made, including previous and new values when applicable.
  - **Format:** Structured JSON data.
  - **Additional note:** For example, a task's status changing from `To Do` to `In Progress`.
- **`changed_at`**
  - **Decision:** Required.
  - **Reason:** Records when the action occurred.
  - **Additional note:** The database can automatically assign the timestamp when the audit entry is created.

### 12.2 Additional Field Notes

- Each audit log entry records an action performed by a user.
- A user can have multiple audit log entries.
- The `entity` and `entity_id` attributes identify the affected record.
- `entity_id` is not a conventional foreign key in this design because it may refer to records in different tables.
- Audit log entries should not be editable or deletable through ordinary application functions.
- Audit history should remain available after an affected record is deleted, where appropriate.
- Users are deactivated rather than permanently deleted. Audit entries should continue to identify deactivated users using their available user information.
- Display `Deleted User` only when the original user's information is genuinely unavailable.
- Audit history is available through the application, including task-level and project-level history.

### 12.3 Decisions Made

- **Which actions should be recorded in the audit history?**
  - **Decision:** Record `create`, `update`, `duplicate`, `archive`, `restore` and `delete` actions.
- **Should users be allowed to edit or delete audit log entries?**
  - **Decision:** No. Users can inspect audit history but cannot edit or delete its entries through ordinary application functions.
- **How should audit logs be retained when a user or affected record is deleted?**
  - **Decision:**
    - Retain audit history where appropriate.
    - Users are deactivated instead of permanently deleted, so their identities remain available in audit history.
    - If an affected record has been deleted, display `Deleted (record)` rather than linking to a record that no longer exists.
- **What format should be used to store the details in `changes`?**
  - **Decision:** Store details of what changed, including the previous and new values when applicable, in structured JSON data.

## 13. Notifications Entity

The `notifications` entity stores notifications received by users, such as task assignments, comments, upcoming deadlines and other relevant task or project updates.

### 13.1 Fields and Decisions

#### Primary Key (PK)

- **`id`**
  - **Decision:** Required.
  - **Reason:** Gives each notification a unique identifier.

#### Foreign Keys (FK)

- **`user_id`**
  - **Decision:** Required; references `users.id`.
  - **Reason:** Identifies the user who receives the notification.
- **`actor_id`**
  - **Decision:** Optional; references `users.id`.
  - **Reason:** Identifies the user who triggered the notification, if applicable. System-generated notifications may not have an actor.

#### Attributes

- **`type`**
  - **Decision:** Required.
  - **Reason:** Identifies the notification category, such as `task_assigned`, `comment_added`, or `deadline_reminder`.
- **`title`**
  - **Decision:** Required.
  - **Reason:** Provides a short notification heading.
- **`message`**
  - **Decision:** Required.
  - **Reason:** Explains what happened or what requires the user's attention.
- **`entity`**
  - **Decision:** Optional.
  - **Reason:** Identifies the type of related record, such as a task or project.
- **`entity_id`**
  - **Decision:** Optional.
  - **Reason:** Identifies the related record. It is a regular attribute rather than a conventional foreign key because it may refer to different entity types.
- **`is_read`**
  - **Decision:** Required; default `false`.
  - **Reason:** Indicates whether the recipient has read the notification.
- **`created_at`**
  - **Decision:** Required; automatically assigned.
  - **Reason:** Records when the notification was created.
- **`read_at`**
  - **Decision:** Optional.
  - **Reason:** Records when the notification was marked as read.

### 13.2 Additional Field Notes

- A user can receive multiple notifications.
- Each notification belongs to one recipient.
- Notifications can be marked as read.
- Notifications may be generated by database triggers or other application events.
- Notifications are stored in the database and can be retrieved when the user returns to the application.
- The related record may no longer exist when a notification is viewed.

### 13.3 Decisions Made

- **Which events should generate notifications?**
  - **Decision:** Generate notifications for supported task events and relevant updates, including task assignments and other configured task changes.
- **Should users be able to delete notifications, or only mark them as read?**
  - **Decision:** Users can mark notifications as read; they cannot delete notifications through the application.
- **How long should notifications be retained?**
  - **Decision:** Retain notifications until and after they are marked as read. The assignment does not specify a retention period. A notification popup may disappear after 5 seconds, but this does not mean the stored notification is deleted.
- **How should notifications related to deleted records be displayed?**
  - **Decision:** Keep the notification history and display a message indicating that the related record has been deleted, without linking to the unavailable record.

## 14. Saved_Views Entity

The `saved_views` entity stores users' customized task views so they can return to their preferred filters, sorting, grouping and layout.

### 14.1 Fields and Decisions

#### Primary Key (PK)

- **`id`**
  - **Decision:** Required.
  - **Reason:** Gives each saved view a unique identifier.

#### Foreign Keys (FK)

- **`user_id`**
  - **Decision:** Required; references `users.id`.
  - **Reason:** Identifies the user who owns the saved view.
- **`project_id`**
  - **Decision:** Optional; references `projects.id`.
  - **Reason:**
    - A non-`NULL` `project_id` associates the view with a specific project.
    - `project_id = NULL` means the saved view is not restricted to one project.

#### Attributes

- **`name`**
  - **Decision:** Required.
  - **Reason:** Stores the name chosen by the user, such as `My Overdue Tasks`.
- **`view_type`**
  - **Decision:** Required.
  - **Possible values:** `list`, `kanban`, `calendar`, `dashboard`, `timeline`.
  - **Reason:** Identifies the layout used to display the tasks.
- **`configuration`**
  - **Decision:** Required.
  - **Possible format:** Structured JSON data.
  - **Reason:** Stores the view's customized filters, sorting, grouping and other relevant settings.
- **`created_at`**
  - **Decision:** Required; automatically assigned.
  - **Reason:** Records when the saved view was created.
- **`updated_at`**
  - **Decision:** Required; automatically maintained.
  - **Reason:** Records when the saved view was last modified.

### 14.2 Additional Field Notes

- A user can create multiple saved views.
- Each saved view belongs to one user.
- Users can rename, edit and delete their saved views.
- The `configuration` attribute allows different combinations of filters, sorting, grouping and layout to be stored without creating separate database columns for every setting.
- The database can use a JSON-compatible column type, such as PostgreSQL `JSONB`, for `configuration`.
- Saved views are associated with their owning user and can optionally be associated with a project.

### 14.3 Decisions Still to Investigate

- Should users be able to share saved views with other users?
- Should users be able to set a default saved view?
- What should happen to saved views when their owner or associated project is deleted?

### 14.4 Short Example

```json
{
  "filters": {
    "status": ["In Progress"],
    "priority": ["High", "Urgent"]
  },
  "sort": {
    "field": "due_date",
    "direction": "asc"
  },
  "groupBy": "status"
}
```

## DATABASE DESIGN

### 1. Purpose

This document describes the database design for the Advanced Task Management System. It identifies the entities, their relationships and the main data-integrity rules implemented or supported by the database.

### 2. ERD

The ERD contains 14 entities:

1. `projects`
2. `sections`
3. `tasks`
4. `users`
5. `teams`
6. `team_members`
7. `checklist_items`
8. `tags`
9. `task_tags`
10. `task_dependencies`
11. `comments`
12. `audit_logs`
13. `notifications`
14. `saved_views`

### 3. Main Relationships

- One project can contain zero or many tasks. A task may belong to a project or exist as a standalone task without one.
- One project can contain zero or many sections. Each section belongs to exactly one project.
- A section can contain zero or many tasks. A task may have no section.
- A task can have zero or many subtasks. A subtask references its parent through `parent_task_id`.
- A user can be assigned zero or many tasks. A task may have no assignee.
- A project belongs to an owner and may optionally be associated with a team.
- A team can have zero or many members through `team_members`.
- A user can belong to teams through `team_members`.
- A task can contain zero or many checklist items.
- Checklist items can have nested child items.
- Tasks and tags have a many-to-many relationship through `task_tags`.
- Tasks can depend on other tasks through `task_dependencies`.
- Tasks can have comments written by users.
- Users can have audit records and receive notifications.
- Users can create and manage saved views. A saved view may optionally be associated with a project.

### 4. Data Integrity Rules

- Primary keys uniquely identify records.
- Foreign keys maintain valid relationships between records.
- A task cannot be its own parent or depend on itself.
- Circular task dependencies must be prevented.
- The same task-tag association cannot be duplicated.
- The same task dependency pair cannot be duplicated.
- If a task has a `section_id`, that section must belong to the same project referenced by the task `project_id`.
- Standalone tasks may have a `NULL` `project_id` and must not be assigned to a section belonging to an unrelated project.
- Enforce relationship rules through appropriate database constraints, database functions or application validation, and test them during implementation.
- Required fields must be validated before data is saved.
- Row Level Security (RLS) policies must restrict access to records according to the authenticated user's permissions.

### 5. Design Decisions and Assumptions

- `parent_task_id` represents the parent task; a `NULL` value indicates a task without a parent.
- `project_id` is optional for tasks, allowing standalone tasks.
- `section_id` is optional for tasks.
- `projects.team_id` is optional because a project may be personal rather than team-based.
- `archived_at` represents task or project archiving. Archiving preserves the record so it can be restored.
- Team soft deletion uses `teams.deleted_at` and retains the team record and its membership records.
- `task_dependencies` stores the dependent task and its prerequisite task.
- `entity_id` in `audit_logs` and `notifications` is a polymorphic reference, identified together with the entity type.
- Audit history should be preserved when an associated record is deleted.
- Recurrence rules are handled by application logic. Persistent recurrence storage and automatic generation rules are separate considerations.
- Database constraints, migrations and RLS policies support data integrity and access control.

### 6. Deletion Policy

| Record being deleted | Decision and documentation |
| -------------------- | -------------------------- |
| Task | Deleting a task removes its associated comments, checklist items, dependency records and subtasks according to the task deletion rules. Relevant audit history and notification history should be retained where appropriate. References to a deleted task must not lead users to a record that no longer exists. |
| Tag | Remove the related `task_tags` associations. |
| Team | Soft deletion sets `teams.deleted_at` and retains the team record and its `team_members` records. Restoring the team makes its previous membership available again. Permanent deletion is separate and cascades to its membership records; users are never deleted as a result of deleting a team. |
| Project | Archiving a project must preserve its historical data. Permanent deletion is a separate operation and is irreversible under the current design. Its effects on related tasks, sections, saved views and retained audit history must follow the database deletion rules. |
| User | Users are deactivated instead of permanently deleted. Deactivated users remain identifiable in audit history. The application should distinguish deactivated accounts from records whose user information is genuinely unavailable. |
| Parent checklist item | Deleting a parent checklist item also deletes its nested children so that no orphaned checklist items remain. |

### 7. Status

The data model and ERD have been designed and incorporated into the application's database structure. Database migrations, relationships, integrity rules and access-control policies have been implemented. The application has also been tested against its main database workflows.

### 8. Entity Relationship Diagram

The ERD illustrates the 14 database entities and their relationships, including the `teams` and `team_members` entities.

![Entity Relationship Diagram](../img/advanced_task_mgmt_system_erd.jpg)

# Application Architecture

## 1. Frontend

- React
- TypeScript (Strict Mode)
- Vite
- React Router
- Reusable Hooks and Utilities: React Hooks + Reusable Utility Functions
- Form Validation: TypeScript-based validation with reusable validation functions
- Loading Handling: Loading states and components
- Error Handling: Error states and messages

### 1.1 Clear Component Architecture

```text
App
├─ Providers (wrap the whole app)
│   ├─ AuthProvider            who is logged in (Supabase Auth)
│   ├─ StateProvider           shared application state (Context + useReducer)
│   ├─ ThemeProvider           light/dark theme
│   └─ ToastProvider           success/error messages
│
├── Authentication
│   ├── RegisterPage
│   ├── LoginPage
│   ├── ForgotPasswordPage
│   └── ResetPasswordPage
│
├─ Layout
│   ├─ Sidebar
│   │   ├─ ProjectSwitcher     switch between projects
│   │   └─ NavLinks            Dashboard, List, Board, Calendar, Timeline
│   ├─ TopBar
│   │   ├─ GlobalSearch        search tasks across projects
│   │   ├─ NotificationBell    unread count, opens NotificationPanel
│   │   ├─ ThemeToggle         light/dark switch
│   │   └─ UserMenu            profile, log out
│   └─ PageArea                where the current page is shown
│
├─ Global overlays (available on every page)
│   ├─ CommandPalette          Ctrl+K popup: search commands and navigate
│   │   └─ CommandItem
│   └─ NotificationPanel       list of in-app notifications
│       └─ NotificationItem
│
├─ Pages (one per route)
│   ├─ DashboardPage
│   │   ├─ StatCard            completion numbers
│   │   ├─ StatusChart         tasks by status
│   │   ├─ PriorityChart       tasks by priority
│   │   ├─ ProgressSummary     project progress bars
│   │   ├─ OverdueList
│   │   └─ UpcomingList
│   ├─ ListPage
│   │   ├─ FilterBar           project, status, priority, assignee, tag, date
│   │   ├─ GroupBySelect
│   │   ├─ SavedViewsMenu      pick a saved view
│   │   ├─ SaveViewDialog      save, rename, delete a view
│   │   ├─ BulkActionBar       appears when tasks are selected
│   │   ├─ TaskTable           sortable columns, pagination
│   │   │   └─ GroupHeader
│   │   └─ Pagination
│   ├─ BoardPage
│   │   └─ KanbanBoard
│   │       └─ KanbanColumn    one per status
│   │           └─ TaskCard    draggable with dnd-kit
│   ├─ CalendarPage
│   │   └─ CalendarView        FullCalendar, month/week navigation
│   │       └─ CalendarTaskEvent
│   ├─ TimelinePage
│   │   └─ TimelineView        task durations on a time axis
│   │       ├─ TimelineBar
│   │       ├─ DependencyArrow
│   │       └─ ConflictWarning
│   ├─ ProjectPage
│   │   ├─ ProjectForm         name, description, color, dates
│   │   ├─ SectionList
│   │   │   └─ SectionForm
│   │   ├─ TagManager          create and edit tags
│   │   ├─ ProjectProgress
│   │   ├─ ArchiveProjectButton
│   │   └─ AuditHistoryPanel   project-wide change history
│   ├─ TeamsPage
│   │   ├─ TeamList
│   │   ├─ TeamForm
│   │   └─ TeamMembers
│   ├─ AuditHistoryPage        view audit history
│   ├─ SettingsPage            account and application preferences
│   ├─ NotFoundPage
│   └─ ImportExportPage        export project data, import JSON/CSV
│       ├─ ExportButton
│       ├─ ImportFileInput
│       └─ ImportErrorList     shows invalid rows without saving anything
│
├─ Task components (used by task-related pages)
│   ├─ TaskCard                reusable task summary
│   ├─ TaskDialog              full task details, with tabs:
│   │   ├─ TaskForm            title, description, dates, status, priority
│   │   ├─ ChecklistEditor     checklist items
│   │   ├─ DependencyPicker    choose tasks this one waits for
│   │   ├─ DependencyList      shows the dependency relationships
│   │   ├─ CommentList
│   │   │   └─ CommentForm
│   │   └─ AuditHistoryPanel   this task's change history
│   ├─ TaskActionsMenu         duplicate, archive, delete
│   ├─ StatusBadge
│   ├─ PriorityBadge
│   ├─ DueDateLabel            shows overdue or due soon
│   ├─ TaskProgressBar         completion percentage
│   ├─ AssigneeSelect
│   ├─ TagSelect
│   └─ DateField
│
└─ Shared UI (the design system)
    ├─ ConfirmDialog           confirm before destructive actions
    ├─ EmptyState
    ├─ ErrorMessage
    ├─ LoadingSpinner
    ├─ FormField               label, input, validation message
    ├─ PageHeader
    ├─ Toast
    └─ ErrorBoundary           catches unexpected crashes
```

### 1.2 Libraries

a. Drag and Drop

- **Library:** @dnd-kit
- **Reasons:**
  - Provides ready-made drag-and-drop functionality for React.
  - Supports sortable and moving items between containers, which is useful for features such as reordering and moving tasks between status columns.
  - Reduces the amount of custom drag-and-drop logic that needs to be developed.

b. Calendars

- **Library:** FullCalendar
- **Reasons:**
  - Provides a ready-made calendar interface that integrates with React.
  - Supports different calendar views and event displays, making it suitable for showing tasks according to their dates.
  - Reduces the need to build calendar layouts and navigation from scratch, allowing more development time to be spent on integrating calendar events with the task management features.

c. Charts

- **Library:** Recharts
- **Reasons:**
  - Integrates with React and provides various chart types for visualizing task and project statistics.
  - This allows the dashboard to display information such as task status distribution and project progress in a visual format.
  - Its reusable chart components and customization options also make it easier to maintain and adapt charts to the app's requirements.

d. Date Handling

- **Library:** date-fns
- **Reasons:**
  - Provides reusable functions for formatting, comparing and calculating dates.
  - Useful for handling task due dates, identifying overdue tasks and displaying dates consistently throughout the app.
  - Supports TypeScript and allows individual functions to be imported as needed, reducing the need to implement common date operations from scratch.

e. State Management

- **Library:** React Hooks (Context + useReducer)
- **Reasons:**
  - Manage shared application state without introducing an additional state-management library.
  - Context allows different components, such as the task list, dashboard and calendar, to access shared data without passing props through multiple component layers.
  - useReducer provides a centralized approach to handling state updates, such as creating, editing, deleting and completing tasks.
  - Combining these Hooks helps organize state management as the application grows.
  - State is organized into focused contexts to avoid placing unrelated application data into one global context.

f. Timeline/Gantt

- **Library:** @jaeungkim/gantt-chart
- **Reasons:**
  - Provides an interactive Gantt chart that can display task durations, completion progress and dependencies along a timeline.
  - Users can adjust task dates and durations through drag-and-drop interactions, reducing the need to implement chart features from scratch.
  - Supports React and TypeScript, making it suitable for the application's technology stack.
  - Additional scheduling rules, such as dependency validation and conflict warnings, are handled by the application logic.

g. Profile Picture Cropper

- **Library:** React Easy Crop
- **Reasons:**
  - Provides an interactive cropping interface that allows users to adjust the position and zoom level of their profile picture.
  - Allows users to crop an image into a square format before uploading it.
  - Helps ensure profile pictures are properly positioned and consistently displayed throughout the application.
  - Supports a better user experience by allowing users to preview and adjust their profile picture before saving it.
  - Reduces the need to implement image cropping functionality manually, saving development time while keeping the implementation manageable.

## 2. Backend & Database

Supabase with Auth

- **Supabase:** Provides a PostgreSQL database for storing application data, which includes:
  1. `tasks`
  2. `projects`
  3. `sections`
  4. `users`
  5. `teams`
  6. `team_members`
  7. `checklist_items`
  8. `task_tags`
  9. `tags`
  10. `task_dependencies`
  11. `comments`
  12. `notifications`
  13. `audit_logs`
  14. `saved_views`
- **Supabase Auth:** Supports user registration and sign-in, allowing users to access the application through authenticated accounts.
- **Row Level Security (RLS):** Enforces database access policies and helps ensure that users can only access records they are authorized to view or modify.
- **Database functions and triggers:** Support database-level operations and automated actions, including data validation and configured notification or audit-related operations.
- The application communicates with Supabase through its API modules rather than requiring a separate custom backend server.
- Supabase provides managed database and authentication services. Application security still depends on correctly configured RLS policies, database constraints and application-level validation.

## 3. Folder Structure

```text
src/
├── api/
│   ├── supabase.ts
│   ├── userApi.ts
│   ├── teamApi.ts
│   ├── teamMemberApi.ts
│   ├── authApi.ts
│   ├── taskApi.ts
│   ├── taskApi.test.ts
│   ├── taskDependencyApi.ts
│   ├── taskDependencyApi.test.ts
│   ├── projectApi.ts
│   ├── sectionApi.ts
│   ├── importExportApi.ts
│   ├── notificationApi.ts
│   ├── commentApi.ts
│   ├── checklistApi.ts
│   ├── tagApi.ts
│   ├── savedViewApi.ts
│   ├── auditApi.ts
│   └── auditApi.test.ts
│
├── assets/
│   └── images/
│       ├── appicon.png
│       ├── calendar.png
│       ├── clock.png
│       ├── dashboard.png
│       ├── kanban.png
│       ├── notification.png
│       ├── projects.png
│       ├── teams.png
│       ├── timeline.png
│       └── todo.png
│
├── components/
│   ├── layout/
│   │   ├── page-area/
│   │   │   └── PageArea.tsx
│   │   ├── sidebar/
│   │   │   ├── Sidebar.tsx
│   │   │   └── NavLinks.tsx
│   │   ├── topbar/
│   │   │   ├── TopBar.tsx
│   │   │   ├── GlobalSearch.tsx
│   │   │   ├── NotificationBell.tsx
│   │   │   └── UserMenu.tsx
│   │   └── AppLayout.tsx
│   │
│   ├── overlays/
│   │   ├── CommandPalette.tsx
│   │   ├── NotificationPanel.tsx
│   │   ├── NotificationPanel.test.tsx
│   │   └── NotificationItem.tsx
│   │
│   ├── tasks/
│   │   ├── AuditHistoryPanel.tsx
│   │   ├── ChecklistEditor.tsx
│   │   ├── CommentForm.tsx
│   │   ├── CommentList.tsx
│   │   ├── TagSelect.tsx
│   │   ├── TaskCard.tsx
│   │   ├── TaskDialog.test.tsx
│   │   ├── TaskDialog.tsx
│   │   ├── TaskForm.test.tsx
│   │   ├── TaskForm.tsx
│   │   └── TaskProgressBar.tsx
│   │
│   └── ui/
│       ├── AuthBrand.tsx
│       ├── ConfirmDialog.tsx
│       └── Toast.tsx
│
├── features/
│   ├── list/
│   │   ├── FilterBar.tsx
│   │   ├── FilterBar.test.tsx
│   │   ├── GroupBySelect.tsx
│   │   ├── SavedViewsMenu.tsx
│   │   ├── SaveViewDialog.tsx
│   │   ├── EditViewDialog.tsx
│   │   ├── RenameViewDialog.tsx
│   │   ├── BulkActionBar.tsx
│   │   ├── TaskTable.tsx
│   │   ├── TaskSearchBar.tsx
│   │   ├── GroupHeader.tsx
│   │   ├── DeleteConfirmMenu.tsx
│   │   ├── TaskDeletion.test.tsx
│   │   └── Pagination.tsx
│   │
│   ├── board/
│   │   ├── KanbanDropSlot.tsx
│   │   ├── KanbanBoard.tsx
│   │   ├── KanbanBoard.test.tsx
│   │   ├── KanbanColumn.tsx
│   │   └── TaskCard.tsx
│   │
│   ├── calendar/
│   │   ├── CalendarView.tsx
│   │   └── CalendarTaskEvents.tsx
│   │
│   ├── dashboard/
│   │   ├── StatCard.tsx
│   │   ├── StatusChart.tsx
│   │   ├── PriorityChart.tsx
│   │   ├── ProgressSummary.tsx
│   │   ├── OverdueList.tsx
│   │   └── UpcomingList.tsx
│   │
│   ├── timeline/
│   │   ├── timelineMapper.ts
│   │   ├── timelineConflictChecker.ts
│   │   ├── timelineWorkloadChecker.ts
│   │   ├── TimelineView.tsx
│   │   ├── TimelineBar.tsx
│   │   ├── DependencyArrow.tsx
│   │   └── ConflictWarning.tsx
│   │
│   ├── teams/
│   │   ├── PeopleList.tsx
│   │   ├── TeamList.tsx
│   │   ├── TeamForm.tsx
│   │   └── TeamMembers.tsx
│   │
│   └── projects/
│       ├── ProjectForm.tsx
│       ├── TagManager.tsx
│       └── AuditHistoryPanel.tsx
│
├── hooks/
│   ├── useAuth.ts
│   ├── useTasks.test.ts
│   ├── useTasks.ts
│   ├── useProjects.ts
│   ├── useSections.ts
│   ├── useTags.ts
│   ├── useNotifications.ts
│   ├── useGlobalSearch.ts
│   └── useTeams.ts
│
├── logic/
│   ├── taskFilters.ts
│   ├── taskFilters.test.ts
│   ├── taskSorting.ts
│   ├── taskSorting.test.ts
│   ├── taskGrouping.ts
│   ├── taskOrdering.ts
│   ├── dependencyRules.ts
│   ├── dependencyRules.test.ts
│   ├── checklistRules.ts
│   ├── progressCalculation.ts
│   ├── recurrenceRules.ts
│   └── importValidation.ts
│
├── state/
│   ├── AuthContext.tsx
│   ├── StateContext.tsx
│   ├── ThemeContext.tsx
│   ├── ToastContext.tsx
│   └── taskReducer.ts
│
├── types/
│   ├── task.ts
│   ├── project.ts
│   ├── section.ts
│   ├── tag.ts
│   ├── user.ts
│   ├── team.ts
│   ├── savedView.ts
│   ├── checklist.ts
│   ├── comment.ts
│   ├── notification.ts
│   ├── audit.ts
│   └── globalSearch.ts
│
├── pages/
│   ├── AuditHistoryPage.test.tsx
│   ├── AuditHistoryPage.tsx
│   ├── LoginPage.tsx
│   ├── RegisterPage.tsx
│   ├── ForgotPasswordPage.tsx
│   ├── ResetPasswordPage.tsx
│   ├── DashboardPage.tsx
│   ├── ListPage.tsx
│   ├── BoardPage.tsx
│   ├── CalendarPage.tsx
│   ├── TimelinePage.tsx
│   ├── ProjectPage.tsx
│   ├── TeamsPage.tsx
│   ├── SettingsPage.tsx
│   └── ImportExportPage.tsx
│
├── styles/
│   ├── App.css
│   ├── AuditHistory.css
│   ├── AuditHistoryPanel.css
│   ├── auth.css
│   ├── Board.css
│   ├── CalendarView.css
│   ├── CommandPalette.css
│   ├── Dashboard.css
│   ├── GlobalSearch.css
│   ├── ImportExportPage.css
│   ├── NotificationPanel.css
│   ├── PageArea.css
│   ├── SettingsPage.css
│   ├── Sidebar.css
│   ├── Teams.css
│   ├── Theme.css
│   ├── Timeline.css
│   ├── toast.css
│   ├── TopBar.css
│   └── UserMenu.css
│
├── utils/
│   ├── formDraft.ts
│   ├── exportData.ts
│   ├── tagColor.ts
│   ├── dateUtils.test.ts
│   └── dateUtils.ts
│
├── test/
│   └── setup.ts
│
├── App.tsx
└── main.tsx
```

## 4. Application Architecture with Explanation

### a. The diagram of OVERALL APPLICATION ARCHITECTURE

![Application Architecture](../img/app_architect_advanced_task_mgmt_system.jpg)

### b. Explanation

i. **The BIG Picture**

**Advanced Task Management System** is a feature-rich task management application implemented with React and TypeScript and runs in the user's browser. The application follows a layered architecture to separate the user interface, state management, business logic and database communication.

The backend services are provided by Supabase rather than a separate custom application server. The application communicates with Supabase through its API modules. Supabase provides the PostgreSQL database, user authentication through Supabase Auth and database access control through Row Level Security (RLS).

ii. **The 4 Layers**

- **User Interface:** Displays the pages and components that users interact with. It handles user input and presents application data, loading states, errors and feedback. Components access application data through the state and API-related application structures rather than directly communicating with Supabase.
- **State:** Manages shared application data using React Hooks, including Context and useReducer. The different views (List, Kanban Board, Calendar, Dashboard and Timeline/Gantt) use shared application state so that updates can be reflected consistently across the application.
- **Business Logic:** Contains reusable TypeScript functions that handle application rules and calculations. Examples include task validation, circular dependency checks, filtering, sorting, overdue and due-soon calculations, progress calculations and import validation.
- **API:** Contains the modules responsible for communicating with Supabase. These modules load and save application data, perform database operations and handle errors so that the rest of the application does not need to manage database requests directly.

The layers are separated by responsibility, although some application workflows may involve more than one layer. This separation helps keep the code organized and easier to maintain.

iii. **Example: When a user drags a task to 'Done'**

**How it works:**

1. The UI detects the drag-and-drop action and reports the requested status change.
2. The application checks the relevant task rules, including whether the task's dependencies are finished.
3. If the change is valid, the application updates the task through the state and API workflows and records the relevant audit history.
4. If the change is invalid, the UI shows a warning and the task remains in its previous valid status.
5. The shared application state reflects the successful update.
6. The affected views display the updated task information and a success toast provides feedback to the user.

iv. **Advanced Feature Integration**

| Feature | How it works across the layers |
| ------- | ------------------------------ |
| Command palette | A UI overlay (Ctrl+K) that provides commands and navigation. Selected actions use the application's existing navigation and task-management workflows. |
| Import/export | Export generates JSON or CSV data from the application. Import is validated by `importValidation.ts` and only saved through the API layer when the imported data passes validation. |
| Notifications | Configured database and application events create notification records in `notifications`. The notification API retrieves the records, and the notification bell and panel display them to the user. |
| Audit history | The API layer records important changes in `audit_logs`, and the audit history page and panels retrieve and display those records. |
| Teams | `teamApi.ts` manages team records, `teamMemberApi.ts` manages team membership, and `TeamsPage` displays teams and their members. Database policies enforce the relevant access permissions. |
| Task assignment | Tasks remain assigned to individual users through `tasks.assignee_id`. The assignment interface uses registered users and team-related information where applicable. |
| Task dependencies | Dependency rules validate relationships between tasks, prevent circular dependencies and support scheduling checks in the Timeline/Gantt view. |
| Saved views | Saved view records store user-specific view configurations. The List view allows users to select, create, rename and delete saved views. |

v. **Reasons for this design**

- Supabase provides managed PostgreSQL database and authentication services, reducing the need to build a separate backend server and authentication system from scratch.
- A relational database suits the application's related data, including projects, tasks, users, teams and their associated records.
- Row Level Security (RLS) and database constraints provide database-level access control and data-integrity protection.
- Separating the user interface, state management, business logic and API operations makes the application easier to understand, maintain and test.
- Shared state helps keep task information consistent across the different views.
- Reusable components and utility functions reduce duplicated code.

vi. **Trade-offs and known limitations**

- Some application rules run in the browser and could be bypassed by a user who attempts to make direct requests. Database constraints, database functions and RLS policies provide additional protection for important operations.
- Notifications are stored in the database and can be retrieved when the user opens the application. The application does not provide a separate push-notification service or guarantee real-time alerts while it is closed.
- Context and useReducer require careful state organization. Focused contexts, memoization and other rendering optimizations are used to reduce unnecessary updates.
- The application is designed for its current project scope. Very large datasets may still require further profiling, pagination or additional performance improvements as usage grows.

<hr>
