-- ============================================================
-- TaskHub - Database Triggers
-- Migration: 003_database_triggers.sql
--
-- Purpose:
-- Creates the application-defined database triggers used
-- by TaskHub.
--
-- Includes:
-- - Project and team ownership
-- - Team creator membership
-- - Task creator and assignee validation
-- - Task dependency validation
-- - Task assignment audit logging
-- - Task notifications
-- - User profile creation and email synchronization
-- - Automatic RLS enablement for public tables
--
-- This migration assumes:
-- 001_initial_schema.sql
-- 002_database_functions.sql
-- have been applied successfully.
--
-- Supabase-managed platform triggers are not recreated here.
-- ============================================================


-- ============================================================
-- 1. PROJECT OWNERSHIP TRIGGER
-- ============================================================

DROP TRIGGER IF EXISTS set_project_ownership_before_insert
ON public.projects;

CREATE TRIGGER set_project_ownership_before_insert
BEFORE INSERT ON public.projects
FOR EACH ROW
EXECUTE FUNCTION public.set_project_ownership();


-- ============================================================
-- 2. TEAM OWNERSHIP AND MEMBERSHIP TRIGGERS
-- ============================================================

DROP TRIGGER IF EXISTS set_team_creator_before_insert
ON public.teams;

CREATE TRIGGER set_team_creator_before_insert
BEFORE INSERT ON public.teams
FOR EACH ROW
EXECUTE FUNCTION public.set_team_creator();


DROP TRIGGER IF EXISTS add_team_creator_as_member_after_insert
ON public.teams;

CREATE TRIGGER add_team_creator_as_member_after_insert
AFTER INSERT ON public.teams
FOR EACH ROW
EXECUTE FUNCTION public.add_team_creator_as_member();


-- ============================================================
-- 3. TASK CREATOR AND ASSIGNEE VALIDATION TRIGGERS
-- ============================================================

DROP TRIGGER IF EXISTS prevent_task_creator_change
ON public.tasks;

CREATE TRIGGER prevent_task_creator_change
BEFORE UPDATE ON public.tasks
FOR EACH ROW
EXECUTE FUNCTION public.prevent_task_creator_change();


DROP TRIGGER IF EXISTS validate_task_assignee_before_write
ON public.tasks;

CREATE TRIGGER validate_task_assignee_before_write
BEFORE INSERT OR UPDATE ON public.tasks
FOR EACH ROW
EXECUTE FUNCTION public.validate_task_assignee();


-- ============================================================
-- 4. STANDALONE TASK ASSIGNMENT AUDIT TRIGGER
-- ============================================================

DROP TRIGGER IF EXISTS prevent_standalone_assignee_restrictions
ON public.tasks;

CREATE TRIGGER prevent_standalone_assignee_restrictions
BEFORE UPDATE ON public.tasks
FOR EACH ROW
EXECUTE FUNCTION public.prevent_standalone_assignee_restrictions();


-- ============================================================
-- 5. TASK DEPENDENCY VALIDATION TRIGGER
-- ============================================================

DROP TRIGGER IF EXISTS validate_task_dependency_trigger
ON public.task_dependencies;

CREATE TRIGGER validate_task_dependency_trigger
BEFORE INSERT OR UPDATE ON public.task_dependencies
FOR EACH ROW
EXECUTE FUNCTION public.validate_task_dependency();


-- ============================================================
-- 6. TASK NOTIFICATION TRIGGERS
-- ============================================================

DROP TRIGGER IF EXISTS trigger_task_creation_notification
ON public.tasks;

CREATE TRIGGER trigger_task_creation_notification
AFTER INSERT ON public.tasks
FOR EACH ROW
EXECUTE FUNCTION public.notify_task_creation();


DROP TRIGGER IF EXISTS trigger_task_event_notifications
ON public.tasks;

CREATE TRIGGER trigger_task_event_notifications
AFTER UPDATE ON public.tasks
FOR EACH ROW
EXECUTE FUNCTION public.notify_task_event_changes();


-- ============================================================
-- 7. AUTHENTICATION USER PROFILE TRIGGERS
-- ============================================================

-- Create a public.users profile when a new auth user is created.

DROP TRIGGER IF EXISTS on_auth_user_created
ON auth.users;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user();


-- Synchronize the public.users email when the auth email changes.

DROP TRIGGER IF EXISTS on_auth_user_email_updated
ON auth.users;

CREATE TRIGGER on_auth_user_email_updated
AFTER UPDATE OF email ON auth.users
FOR EACH ROW
WHEN (OLD.email IS DISTINCT FROM NEW.email)
EXECUTE FUNCTION public.sync_user_email();


-- ============================================================
-- 8. AUTOMATIC RLS ENABLEMENT EVENT TRIGGER
-- ============================================================

-- Automatically enables RLS on newly created public tables.
-- The event-trigger function is defined in 002_database_functions.sql.

DROP EVENT TRIGGER IF EXISTS ensure_rls;

CREATE EVENT TRIGGER ensure_rls
ON ddl_command_end
EXECUTE FUNCTION public.rls_auto_enable();


-- ============================================================
-- END OF DATABASE TRIGGERS MIGRATION
-- ============================================================
