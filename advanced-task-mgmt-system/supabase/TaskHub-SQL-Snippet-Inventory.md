# TaskHub - Saved SQL Snippet Inventory

**Project:** TaskHub
**Supabase project ref:** `undvrshxcqtzpnoymvdi`
**Expected saved snippets:** 76
**Inventory entries:** 76
**Purpose:** Track every saved SQL snippet while preparing a reproducible database setup.

## Important handling rules

- This inventory preserves the exact snippet names supplied by the project owner.
- No saved snippet has been deleted, renamed, or executed as part of this inventory.
- A snippet's name alone is not enough to determine its SQL contents or whether it belongs in a final migration.
- Each snippet must eventually be classified after its SQL content is reviewed as one of:
  - Included in a clean, ordered migration (or represented by the current schema).
  - Superseded/historical.
  - Diagnostic/debugging.
  - Supabase-managed/platform-specific.
  - Not applicable, with a documented reason.
- Do not replay all snippets in their saved order against the live database.
- Do not mark a snippet as reviewed until its actual SQL content has been inspected and compared with the live database.

## Complete name inventory

| # | Exact saved snippet name | Review status |
|---:|---|---|
| 1 | `prevent_task_creator_change` | Pending content review |
| 2 | `fk_update_created_by_tasks` | Pending content review |
| 3 | `users_can_delete_own_pfp` | Pending content review |
| 4 | `users_can_replace_own_pfp` | Pending content review |
| 5 | `users_can_upload_own_pfp` | Pending content review |
| 6 | `authenticated_users_can_view_avatars` | Pending content review |
| 7 | `debug_team_project_creation` | Pending content review |
| 8 | `validate_task_dependency` | Pending content review |
| 9 | `update_task_project_assignment` | Pending content review |
| 10 | `validate_task_assignee` | Pending content review |
| 11 | `restrict_task_creation` | Pending content review |
| 12 | `allow_task_creation_by_creator` | Pending content review |
| 13 | `update_task_rls_policies` | Pending content review |
| 14 | `update_task_accessibilities` | Pending content review |
| 15 | `delete_rls_policies_update` | Pending content review |
| 16 | `task_creation_notification_trigger` | Pending content review |
| 17 | `prevent_standalone_assignee_restrictions` | Pending content review |
| 18 | `task_access_migration` | Pending content review |
| 19 | `unrestricted_SELECT_policy_replacement` | Pending content review |
| 20 | `update can_access_task()` | Pending content review |
| 21 | `make_created_by_immutable` | Pending content review |
| 22 | `task_restrictive_policies_replacement` | Pending content review |
| 23 | `task_rls_policies_update` | Pending content review |
| 24 | `add_creator_in_task_column` | Pending content review |
| 25 | `old_unrestricted_policies_removal` | Pending content review |
| 26 | `add_replacement_permissive_policies_2` | Pending content review |
| 27 | `add_restrictive_rls_policies` | Pending content review |
| 28 | `helper_functions` | Pending content review |
| 29 | `simplify_project_visibility_checks` | Pending content review |
| 30 | `old_unrestricted_project_policies_removal` | Pending content review |
| 31 | `add_replacement_permissive_policies` | Pending content review |
| 32 | `add_restrictive_project_policies` | Pending content review |
| 33 | `project_access_helper_functions` | Pending content review |
| 34 | `adjust_select_policies` | Pending content review |
| 35 | `old_unrestricted_team_policies_removal` | Pending content review |
| 36 | `replacement_permissive_policies` | Pending content review |
| 37 | `add_restrictive_policies` | Pending content review |
| 38 | `old_permissive_policies_replacement` | Pending content review |
| 39 | `new_security_restrictions` | Pending content review |
| 40 | `team_members_policies_replacement` | Pending content review |
| 41 | `add_creator_as_team_member` | Pending content review |
| 42 | `ownership_triggers` | Pending content review |
| 43 | `add_ownership_columns` | Pending content review |
| 44 | `synchronize_confirmed_user_email` | Pending content review |
| 45 | `store_each_user_avatar_color` | Pending content review |
| 46 | `rls_team_members` | Pending content review |
| 47 | `rls_teams` | Pending content review |
| 48 | `teams_and_team_members_rls_enable` | Pending content review |
| 49 | `team_members` | Pending content review |
| 50 | `teams` | Pending content review |
| 51 | `deadline_processing_function` | Pending content review |
| 52 | `notification_trigger_function_update` | Pending content review |
| 53 | `secure_task_event_notifications` | Pending content review |
| 54 | `import_csv_tasks` | Pending content review |
| 55 | `atomic_json_import_function` | Pending content review |
| 56 | `mismatch_correction_assignments` | Pending content review |
| 57 | `project_section_debug` | Pending content review |
| 58 | `task_datetime_conversion` | Pending content review |
| 59 | `add_task_position` | Pending content review |
| 60 | `recurrence_task` | Pending content review |
| 61 | `autheticated_users_settings` | Pending content review |
| 62 | `change_data_on_tasks` | Pending content review |
| 63 | `alter_user_data` | Pending content review |
| 64 | `user_profile_trigger` | Pending content review |
| 65 | `notifications` | Pending content review |
| 66 | `audit_logs` | Pending content review |
| 67 | `saved_views` | Pending content review |
| 68 | `comments` | Pending content review |
| 69 | `task_dependencies` | Pending content review |
| 70 | `task_tags` | Pending content review |
| 71 | `tags` | Pending content review |
| 72 | `checklist_items` | Pending content review |
| 73 | `tasks` | Pending content review |
| 74 | `sections` | Pending content review |
| 75 | `projects` | Pending content review |
| 76 | `users` | Pending content review |

## Verification status

- [x] All 76 names from the owner's supplied list are present in this inventory.
- [ ] SQL content retrieved for all 76 snippets.
- [ ] Each snippet compared with the current live database.
- [ ] Each snippet assigned a final classification.
- [ ] Final migrations validated in an isolated environment.
