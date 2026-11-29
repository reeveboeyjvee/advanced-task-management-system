-- ============================================================
-- TaskHub - Initial Database Schema
-- Migration: 001_initial_schema.sql
--
-- Purpose:
-- Creates the 14 application tables, columns, relationships,
-- constraints, and additional indexes.
--
-- This migration is intended for a fresh Supabase database.
-- It does not insert real user data or modify existing records.
-- ============================================================

-- ============================================================
-- TaskHub - Required PostgreSQL Extensions
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto
WITH SCHEMA extensions;

CREATE EXTENSION IF NOT EXISTS "uuid-ossp"
WITH SCHEMA extensions;


-- ============================================================
-- 1. USER PROFILES
-- ============================================================

CREATE TABLE public.users (
    id uuid PRIMARY KEY
        REFERENCES auth.users(id) ON DELETE CASCADE,

    name text NOT NULL,

    email text NOT NULL UNIQUE,

    theme text NOT NULL DEFAULT 'light',

    CONSTRAINT users_theme_check
        CHECK (theme IN ('light', 'dark'))
);


-- ============================================================
-- 2. TEAMS
-- ============================================================

CREATE TABLE public.teams (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    name text NOT NULL,

    description text,

    created_at timestamptz NOT NULL DEFAULT now(),

    deleted_at timestamptz,

    created_by uuid
        REFERENCES public.users(id) ON DELETE SET NULL
);


-- ============================================================
-- 3. TEAM MEMBERS
-- ============================================================

CREATE TABLE public.team_members (
    team_id uuid NOT NULL
        REFERENCES public.teams(id) ON DELETE CASCADE,

    user_id uuid NOT NULL
        REFERENCES public.users(id) ON DELETE CASCADE,

    PRIMARY KEY (team_id, user_id)
);


-- ============================================================
-- 4. PROJECTS
-- ============================================================

CREATE TABLE public.projects (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    name text NOT NULL,

    description text,

    color text,

    start_date date,

    end_date date,

    archived_at timestamptz,

    owner_id uuid
        REFERENCES public.users(id) ON DELETE SET NULL,

    team_id uuid
        REFERENCES public.teams(id) ON DELETE RESTRICT,

    CONSTRAINT projects_owner_or_team_check
        CHECK (owner_id IS NULL OR team_id IS NULL)
);


-- ============================================================
-- 5. SECTIONS
-- ============================================================

CREATE TABLE public.sections (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    project_id uuid NOT NULL
        REFERENCES public.projects(id) ON DELETE CASCADE,

    name text NOT NULL,

    position integer NOT NULL DEFAULT 0
);


-- ============================================================
-- 6. TASKS
-- ============================================================

CREATE TABLE public.tasks (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    project_id uuid
        REFERENCES public.projects(id) ON DELETE SET NULL,

    section_id uuid
        REFERENCES public.sections(id) ON DELETE SET NULL,

    parent_task_id uuid
        REFERENCES public.tasks(id) ON DELETE CASCADE,

    assignee_id uuid
        REFERENCES public.users(id) ON DELETE SET NULL,

    title text NOT NULL,

    description text,

    priority text NOT NULL DEFAULT 'Medium',

    status text NOT NULL DEFAULT 'To Do',

    start_date timestamptz,

    due_date timestamptz,

    recurrence text,

    created_at timestamptz NOT NULL DEFAULT now(),

    updated_at timestamptz NOT NULL DEFAULT now(),

    archived_at timestamptz,

    deleted_at timestamptz,

    recurrence_source_id uuid
        REFERENCES public.tasks(id) ON DELETE SET NULL,

    position double precision
        DEFAULT (-EXTRACT(epoch FROM now())),

    created_by uuid DEFAULT auth.uid()
        REFERENCES public.users(id) ON DELETE SET NULL,

    CONSTRAINT tasks_priority_check
        CHECK (
            priority IN ('Low', 'Medium', 'High', 'Urgent')
        ),

    CONSTRAINT tasks_status_check
        CHECK (
            status IN (
                'Backlog',
                'To Do',
                'In Progress',
                'In Review',
                'Done'
            )
        )
);


-- ============================================================
-- 7. TASK DEPENDENCIES
-- ============================================================

CREATE TABLE public.task_dependencies (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    task_id uuid NOT NULL
        REFERENCES public.tasks(id) ON DELETE CASCADE,

    depends_on_task_id uuid NOT NULL
        REFERENCES public.tasks(id) ON DELETE CASCADE,

    CONSTRAINT task_dependencies_not_self_check
        CHECK (task_id <> depends_on_task_id),

    CONSTRAINT task_dependencies_task_id_depends_on_task_id_key
        UNIQUE (task_id, depends_on_task_id)
);


-- ============================================================
-- 8. TAGS
-- ============================================================

CREATE TABLE public.tags (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    name text NOT NULL,

    color text
);


-- ============================================================
-- 9. TASK TAGS
-- ============================================================

CREATE TABLE public.task_tags (
    task_id uuid NOT NULL
        REFERENCES public.tasks(id) ON DELETE CASCADE,

    tag_id uuid NOT NULL
        REFERENCES public.tags(id) ON DELETE CASCADE,

    PRIMARY KEY (task_id, tag_id)
);


-- ============================================================
-- 10. CHECKLIST ITEMS
-- ============================================================

CREATE TABLE public.checklist_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    task_id uuid NOT NULL
        REFERENCES public.tasks(id) ON DELETE CASCADE,

    parent_item_id uuid
        REFERENCES public.checklist_items(id) ON DELETE CASCADE,

    text text NOT NULL,

    is_completed boolean NOT NULL DEFAULT false,

    position integer NOT NULL DEFAULT 0
);


-- ============================================================
-- 11. COMMENTS
-- ============================================================

CREATE TABLE public.comments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    task_id uuid NOT NULL
        REFERENCES public.tasks(id) ON DELETE CASCADE,

    user_id uuid NOT NULL
        REFERENCES public.users(id) ON DELETE CASCADE,

    text text NOT NULL,

    created_at timestamptz NOT NULL DEFAULT now(),

    updated_at timestamptz NOT NULL DEFAULT now()
);


-- ============================================================
-- 12. SAVED VIEWS
-- ============================================================

CREATE TABLE public.saved_views (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id uuid NOT NULL
        REFERENCES public.users(id) ON DELETE CASCADE,

    project_id uuid
        REFERENCES public.projects(id) ON DELETE CASCADE,

    name text NOT NULL,

    view_type text NOT NULL,

    configuration jsonb NOT NULL DEFAULT '{}'::jsonb,

    created_at timestamptz NOT NULL DEFAULT now(),

    updated_at timestamptz NOT NULL DEFAULT now()
);


-- ============================================================
-- 13. NOTIFICATIONS
-- ============================================================

CREATE TABLE public.notifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id uuid NOT NULL
        REFERENCES public.users(id) ON DELETE CASCADE,

    actor_id uuid
        REFERENCES public.users(id) ON DELETE SET NULL,

    type text NOT NULL,

    title text NOT NULL,

    message text NOT NULL,

    entity text,

    entity_id uuid,

    is_read boolean NOT NULL DEFAULT false,

    created_at timestamptz NOT NULL DEFAULT now(),

    read_at timestamptz
);


-- ============================================================
-- 14. AUDIT LOGS
-- ============================================================

CREATE TABLE public.audit_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id uuid
        REFERENCES public.users(id) ON DELETE SET NULL,

    entity text NOT NULL,

    entity_id uuid NOT NULL,

    action text NOT NULL,

    changes jsonb,

    changed_at timestamptz NOT NULL DEFAULT now()
);


-- ============================================================
-- ADDITIONAL INDEXES
-- ============================================================

-- Project ownership and team lookup
CREATE INDEX idx_projects_owner_id
    ON public.projects(owner_id);

CREATE INDEX idx_projects_team_id
    ON public.projects(team_id);


-- Task recurrence lookup
CREATE UNIQUE INDEX idx_tasks_recurrence_source_id_unique
    ON public.tasks(recurrence_source_id)
    WHERE recurrence_source_id IS NOT NULL;


-- Team creator lookup
CREATE INDEX idx_teams_created_by
    ON public.teams(created_by);


-- ============================================================
-- END OF INITIAL SCHEMA MIGRATION
-- ============================================================
