-- ============================================================
-- TaskHub - Row Level Security
-- Migration: 004_row_level_security.sql
--
-- Purpose:
-- Enables Row Level Security (RLS) and recreates the current
-- application policies for all 14 public application tables.
--
-- Includes:
-- - Audit log access
-- - Checklist item access
-- - Comment access
-- - Notification access
-- - Project access
-- - Saved view access
-- - Section access
-- - Shared tag access
-- - Task dependency access
-- - Task tag access
-- - Task access
-- - Team membership access
-- - Team access
-- - User profile access
--
-- This migration assumes:
-- 001_initial_schema.sql
-- 002_database_functions.sql
-- 003_database_triggers.sql
-- have been applied successfully.
--
-- Policy definitions are based on the current Supabase
-- database configuration.
-- ============================================================


-- ============================================================
-- 1. ENABLE ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_dependencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checklist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;


-- ============================================================
-- 2. AUDIT LOG POLICIES
-- ============================================================

DROP POLICY IF EXISTS "Authenticated users can view global tag audit logs"
ON public.audit_logs;

CREATE POLICY "Authenticated users can view global tag audit logs"
ON public.audit_logs
AS PERMISSIVE
FOR SELECT
TO authenticated
USING (entity = 'tag');


DROP POLICY IF EXISTS "Users can create their own audit logs"
ON public.audit_logs;

CREATE POLICY "Users can create their own audit logs"
ON public.audit_logs
AS PERMISSIVE
FOR INSERT
TO authenticated
WITH CHECK (user_id = (SELECT auth.uid()));


DROP POLICY IF EXISTS "Users can view authorized audit logs"
ON public.audit_logs;

CREATE POLICY "Users can view authorized audit logs"
ON public.audit_logs
AS PERMISSIVE
FOR SELECT
TO authenticated
USING (
    (
        entity = 'task'
        AND (
            can_access_task(entity_id)
            OR EXISTS (
                SELECT 1
                FROM public.tasks t
                JOIN public.projects p
                    ON p.id = t.project_id
                WHERE t.id = audit_logs.entity_id
                  AND p.team_id IS NOT NULL
                  AND is_team_creator(p.team_id)
            )
        )
    )
    OR (
        entity = 'project'
        AND (
            can_access_project(entity_id)
            OR EXISTS (
                SELECT 1
                FROM public.projects p
                WHERE p.id = audit_logs.entity_id
                  AND p.team_id IS NOT NULL
                  AND is_team_creator(p.team_id)
            )
        )
    )
    OR (
        entity = 'section'
        AND EXISTS (
            SELECT 1
            FROM public.sections s
            JOIN public.projects p
                ON p.id = s.project_id
            WHERE s.id = audit_logs.entity_id
              AND (
                  can_access_project(p.id)
                  OR (
                      p.team_id IS NOT NULL
                      AND is_team_creator(p.team_id)
                  )
              )
        )
    )
    OR (
        entity = 'team'
        AND (
            is_team_member(entity_id)
            OR is_team_creator(entity_id)
        )
    )
    OR (
        entity = ANY (
            ARRAY['tag', 'import', 'export']::text[]
        )
        AND user_id = (SELECT auth.uid())
    )
);


-- ============================================================
-- 3. CHECKLIST ITEM POLICIES
-- ============================================================

DROP POLICY IF EXISTS "Allow access to task checklist items"
ON public.checklist_items;

CREATE POLICY "Allow access to task checklist items"
ON public.checklist_items
AS PERMISSIVE
FOR ALL
TO authenticated
USING (can_access_task(task_id))
WITH CHECK (can_access_task(task_id));


DROP POLICY IF EXISTS "Restrict checklist item creation"
ON public.checklist_items;

CREATE POLICY "Restrict checklist item creation"
ON public.checklist_items
AS RESTRICTIVE
FOR INSERT
TO authenticated
WITH CHECK (can_access_task(task_id));


DROP POLICY IF EXISTS "Restrict checklist item deletion"
ON public.checklist_items;

CREATE POLICY "Restrict checklist item deletion"
ON public.checklist_items
AS RESTRICTIVE
FOR DELETE
TO authenticated
USING (can_access_task(task_id));


DROP POLICY IF EXISTS "Restrict checklist item updates"
ON public.checklist_items;

CREATE POLICY "Restrict checklist item updates"
ON public.checklist_items
AS RESTRICTIVE
FOR UPDATE
TO authenticated
USING (can_access_task(task_id))
WITH CHECK (can_access_task(task_id));


DROP POLICY IF EXISTS "Restrict checklist item visibility"
ON public.checklist_items;

CREATE POLICY "Restrict checklist item visibility"
ON public.checklist_items
AS RESTRICTIVE
FOR SELECT
TO authenticated
USING (can_access_task(task_id));


-- ============================================================
-- 4. COMMENT POLICIES
-- ============================================================

DROP POLICY IF EXISTS "Allow access to task comments"
ON public.comments;

CREATE POLICY "Allow access to task comments"
ON public.comments
AS PERMISSIVE
FOR SELECT
TO authenticated
USING (can_access_task(task_id));


DROP POLICY IF EXISTS "Allow users to create their own task comments"
ON public.comments;

CREATE POLICY "Allow users to create their own task comments"
ON public.comments
AS PERMISSIVE
FOR INSERT
TO authenticated
WITH CHECK (
    user_id = (SELECT auth.uid())
    AND can_access_task(task_id)
);


DROP POLICY IF EXISTS "Allow users to delete their own task comments"
ON public.comments;

CREATE POLICY "Allow users to delete their own task comments"
ON public.comments
AS PERMISSIVE
FOR DELETE
TO authenticated
USING (
    user_id = (SELECT auth.uid())
    AND can_access_task(task_id)
);


DROP POLICY IF EXISTS "Allow users to update their own task comments"
ON public.comments;

CREATE POLICY "Allow users to update their own task comments"
ON public.comments
AS PERMISSIVE
FOR UPDATE
TO authenticated
USING (
    user_id = (SELECT auth.uid())
    AND can_access_task(task_id)
)
WITH CHECK (
    user_id = (SELECT auth.uid())
    AND can_access_task(task_id)
);


DROP POLICY IF EXISTS "Restrict comment creation"
ON public.comments;

CREATE POLICY "Restrict comment creation"
ON public.comments
AS RESTRICTIVE
FOR INSERT
TO authenticated
WITH CHECK (can_access_task(task_id));


DROP POLICY IF EXISTS "Restrict comment deletion"
ON public.comments;

CREATE POLICY "Restrict comment deletion"
ON public.comments
AS RESTRICTIVE
FOR DELETE
TO authenticated
USING (can_access_task(task_id));


DROP POLICY IF EXISTS "Restrict comment updates"
ON public.comments;

CREATE POLICY "Restrict comment updates"
ON public.comments
AS RESTRICTIVE
FOR UPDATE
TO authenticated
USING (can_access_task(task_id))
WITH CHECK (can_access_task(task_id));


DROP POLICY IF EXISTS "Restrict comment visibility"
ON public.comments;

CREATE POLICY "Restrict comment visibility"
ON public.comments
AS RESTRICTIVE
FOR SELECT
TO authenticated
USING (can_access_task(task_id));


-- ============================================================
-- 5. NOTIFICATION POLICIES
-- ============================================================

DROP POLICY IF EXISTS "Users can update their own notifications"
ON public.notifications;

CREATE POLICY "Users can update their own notifications"
ON public.notifications
AS PERMISSIVE
FOR UPDATE
TO authenticated
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid()));


DROP POLICY IF EXISTS "Users can view their own notifications"
ON public.notifications;

CREATE POLICY "Users can view their own notifications"
ON public.notifications
AS PERMISSIVE
FOR SELECT
TO authenticated
USING (user_id = (SELECT auth.uid()));


-- ============================================================
-- 6. PROJECT POLICIES
-- ============================================================

DROP POLICY IF EXISTS "Allow users to create owned projects"
ON public.projects;

CREATE POLICY "Allow users to create owned projects"
ON public.projects
AS PERMISSIVE
FOR INSERT
TO authenticated
WITH CHECK (
    (
        owner_id = (SELECT auth.uid())
        AND team_id IS NULL
    )
    OR (
        owner_id IS NULL
        AND team_id IS NOT NULL
        AND is_team_member(team_id)
    )
);


DROP POLICY IF EXISTS "Allow users to delete accessible projects"
ON public.projects;

CREATE POLICY "Allow users to delete accessible projects"
ON public.projects
AS PERMISSIVE
FOR DELETE
TO authenticated
USING (can_manage_project(id));


DROP POLICY IF EXISTS "Allow users to update accessible projects"
ON public.projects;

CREATE POLICY "Allow users to update accessible projects"
ON public.projects
AS PERMISSIVE
FOR UPDATE
TO authenticated
USING (can_manage_project(id))
WITH CHECK (
    (
        owner_id = (SELECT auth.uid())
        AND team_id IS NULL
    )
    OR (
        owner_id IS NULL
        AND team_id IS NOT NULL
        AND is_team_member(team_id)
    )
);


DROP POLICY IF EXISTS "Allow users to view accessible projects"
ON public.projects;

CREATE POLICY "Allow users to view accessible projects"
ON public.projects
AS PERMISSIVE
FOR SELECT
TO authenticated
USING (
    owner_id = (SELECT auth.uid())
    OR (
        team_id IS NOT NULL
        AND is_team_member(team_id)
    )
);


DROP POLICY IF EXISTS "Restrict project creation"
ON public.projects;

CREATE POLICY "Restrict project creation"
ON public.projects
AS RESTRICTIVE
FOR INSERT
TO authenticated
WITH CHECK (
    (
        owner_id = (SELECT auth.uid())
        AND team_id IS NULL
    )
    OR (
        owner_id IS NULL
        AND team_id IS NOT NULL
        AND is_team_member(team_id)
    )
);


DROP POLICY IF EXISTS "Restrict project deletion"
ON public.projects;

CREATE POLICY "Restrict project deletion"
ON public.projects
AS RESTRICTIVE
FOR DELETE
TO authenticated
USING (can_manage_project(id));


DROP POLICY IF EXISTS "Restrict project updates"
ON public.projects;

CREATE POLICY "Restrict project updates"
ON public.projects
AS RESTRICTIVE
FOR UPDATE
TO authenticated
USING (can_manage_project(id))
WITH CHECK (
    (
        owner_id = (SELECT auth.uid())
        AND team_id IS NULL
    )
    OR (
        owner_id IS NULL
        AND team_id IS NOT NULL
        AND is_team_member(team_id)
    )
);


DROP POLICY IF EXISTS "Restrict project visibility"
ON public.projects;

CREATE POLICY "Restrict project visibility"
ON public.projects
AS RESTRICTIVE
FOR SELECT
TO authenticated
USING (
    owner_id = (SELECT auth.uid())
    OR (
        team_id IS NOT NULL
        AND is_team_member(team_id)
    )
);


-- ============================================================
-- 7. SAVED VIEW POLICIES
-- ============================================================

DROP POLICY IF EXISTS "Users can create their own saved views"
ON public.saved_views;

CREATE POLICY "Users can create their own saved views"
ON public.saved_views
AS PERMISSIVE
FOR INSERT
TO authenticated
WITH CHECK (user_id = (SELECT auth.uid()));


DROP POLICY IF EXISTS "Users can delete their own saved views"
ON public.saved_views;

CREATE POLICY "Users can delete their own saved views"
ON public.saved_views
AS PERMISSIVE
FOR DELETE
TO authenticated
USING (user_id = (SELECT auth.uid()));


DROP POLICY IF EXISTS "Users can update their own saved views"
ON public.saved_views;

CREATE POLICY "Users can update their own saved views"
ON public.saved_views
AS PERMISSIVE
FOR UPDATE
TO authenticated
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid()));


DROP POLICY IF EXISTS "Users can view their own saved views"
ON public.saved_views;

CREATE POLICY "Users can view their own saved views"
ON public.saved_views
AS PERMISSIVE
FOR SELECT
TO authenticated
USING (user_id = (SELECT auth.uid()));


-- ============================================================
-- 8. SECTION POLICIES
-- ============================================================

DROP POLICY IF EXISTS "Allow access to project sections"
ON public.sections;

CREATE POLICY "Allow access to project sections"
ON public.sections
AS PERMISSIVE
FOR ALL
TO authenticated
USING (can_access_project(project_id))
WITH CHECK (can_access_project(project_id));


DROP POLICY IF EXISTS "Restrict section creation"
ON public.sections;

CREATE POLICY "Restrict section creation"
ON public.sections
AS RESTRICTIVE
FOR INSERT
TO authenticated
WITH CHECK (can_access_project(project_id));


DROP POLICY IF EXISTS "Restrict section deletion"
ON public.sections;

CREATE POLICY "Restrict section deletion"
ON public.sections
AS RESTRICTIVE
FOR DELETE
TO authenticated
USING (can_access_project(project_id));


DROP POLICY IF EXISTS "Restrict section updates"
ON public.sections;

CREATE POLICY "Restrict section updates"
ON public.sections
AS RESTRICTIVE
FOR UPDATE
TO authenticated
USING (can_access_project(project_id))
WITH CHECK (can_access_project(project_id));


DROP POLICY IF EXISTS "Restrict section visibility"
ON public.sections;

CREATE POLICY "Restrict section visibility"
ON public.sections
AS RESTRICTIVE
FOR SELECT
TO authenticated
USING (can_access_project(project_id));


-- ============================================================
-- 9. TAG POLICIES
-- ============================================================

DROP POLICY IF EXISTS "Authenticated users can create tags"
ON public.tags;

CREATE POLICY "Authenticated users can create tags"
ON public.tags
AS PERMISSIVE
FOR INSERT
TO authenticated
WITH CHECK (true);


DROP POLICY IF EXISTS "Authenticated users can delete tags"
ON public.tags;

CREATE POLICY "Authenticated users can delete tags"
ON public.tags
AS PERMISSIVE
FOR DELETE
TO authenticated
USING (true);


DROP POLICY IF EXISTS "Authenticated users can update tags"
ON public.tags;

CREATE POLICY "Authenticated users can update tags"
ON public.tags
AS PERMISSIVE
FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);


DROP POLICY IF EXISTS "Authenticated users can view tags"
ON public.tags;

CREATE POLICY "Authenticated users can view tags"
ON public.tags
AS PERMISSIVE
FOR SELECT
TO authenticated
USING (true);


-- ============================================================
-- 10. TASK DEPENDENCY POLICIES
-- ============================================================

DROP POLICY IF EXISTS "Allow access to task dependencies"
ON public.task_dependencies;

CREATE POLICY "Allow access to task dependencies"
ON public.task_dependencies
AS PERMISSIVE
FOR ALL
TO authenticated
USING (
    can_access_task(task_id)
    AND can_access_task(depends_on_task_id)
)
WITH CHECK (
    can_access_task(task_id)
    AND can_access_task(depends_on_task_id)
);


DROP POLICY IF EXISTS "Restrict dependency creation"
ON public.task_dependencies;

CREATE POLICY "Restrict dependency creation"
ON public.task_dependencies
AS RESTRICTIVE
FOR INSERT
TO authenticated
WITH CHECK (
    can_access_task(task_id)
    AND can_access_task(depends_on_task_id)
);


DROP POLICY IF EXISTS "Restrict dependency deletion"
ON public.task_dependencies;

CREATE POLICY "Restrict dependency deletion"
ON public.task_dependencies
AS RESTRICTIVE
FOR DELETE
TO authenticated
USING (
    can_access_task(task_id)
    AND can_access_task(depends_on_task_id)
);


DROP POLICY IF EXISTS "Restrict dependency updates"
ON public.task_dependencies;

CREATE POLICY "Restrict dependency updates"
ON public.task_dependencies
AS RESTRICTIVE
FOR UPDATE
TO authenticated
USING (
    can_access_task(task_id)
    AND can_access_task(depends_on_task_id)
)
WITH CHECK (
    can_access_task(task_id)
    AND can_access_task(depends_on_task_id)
);


DROP POLICY IF EXISTS "Restrict dependency visibility"
ON public.task_dependencies;

CREATE POLICY "Restrict dependency visibility"
ON public.task_dependencies
AS RESTRICTIVE
FOR SELECT
TO authenticated
USING (
    can_access_task(task_id)
    AND can_access_task(depends_on_task_id)
);


-- ============================================================
-- 11. TASK TAG POLICIES
-- ============================================================

DROP POLICY IF EXISTS "Allow access to task tags"
ON public.task_tags;

CREATE POLICY "Allow access to task tags"
ON public.task_tags
AS PERMISSIVE
FOR ALL
TO authenticated
USING (can_access_task(task_id))
WITH CHECK (can_access_task(task_id));


DROP POLICY IF EXISTS "Restrict task tag assignment"
ON public.task_tags;

CREATE POLICY "Restrict task tag assignment"
ON public.task_tags
AS RESTRICTIVE
FOR INSERT
TO authenticated
WITH CHECK (can_access_task(task_id));


DROP POLICY IF EXISTS "Restrict task tag removal"
ON public.task_tags;

CREATE POLICY "Restrict task tag removal"
ON public.task_tags
AS RESTRICTIVE
FOR DELETE
TO authenticated
USING (can_access_task(task_id));


DROP POLICY IF EXISTS "Restrict task tag updates"
ON public.task_tags;

CREATE POLICY "Restrict task tag updates"
ON public.task_tags
AS RESTRICTIVE
FOR UPDATE
TO authenticated
USING (can_access_task(task_id))
WITH CHECK (can_access_task(task_id));


DROP POLICY IF EXISTS "Restrict task tag visibility"
ON public.task_tags;

CREATE POLICY "Restrict task tag visibility"
ON public.task_tags
AS RESTRICTIVE
FOR SELECT
TO authenticated
USING (can_access_task(task_id));


-- ============================================================
-- 12. TASK POLICIES
-- ============================================================

DROP POLICY IF EXISTS "Allow access to authorized tasks"
ON public.tasks;

CREATE POLICY "Allow access to authorized tasks"
ON public.tasks
AS PERMISSIVE
FOR SELECT
TO public
USING (can_access_task(id));


DROP POLICY IF EXISTS "Allow deletion of authorized tasks"
ON public.tasks;

CREATE POLICY "Allow deletion of authorized tasks"
ON public.tasks
AS PERMISSIVE
FOR DELETE
TO public
USING (can_access_task(id));


DROP POLICY IF EXISTS "Allow task creation by creator"
ON public.tasks;

CREATE POLICY "Allow task creation by creator"
ON public.tasks
AS PERMISSIVE
FOR INSERT
TO public
WITH CHECK (
    created_by = (SELECT auth.uid())
    AND (
        project_id IS NULL
        OR can_access_project(project_id)
    )
);


DROP POLICY IF EXISTS "Allow updates to authorized tasks"
ON public.tasks;

CREATE POLICY "Allow updates to authorized tasks"
ON public.tasks
AS PERMISSIVE
FOR UPDATE
TO public
USING (can_access_task(id))
WITH CHECK (can_access_task(id));


DROP POLICY IF EXISTS "Restrict task creation"
ON public.tasks;

CREATE POLICY "Restrict task creation"
ON public.tasks
AS RESTRICTIVE
FOR INSERT
TO authenticated
WITH CHECK (
    created_by = (SELECT auth.uid())
    AND (
        project_id IS NULL
        OR (
            project_id IS NOT NULL
            AND can_access_project(project_id)
        )
    )
);


DROP POLICY IF EXISTS "Restrict task deletion"
ON public.tasks;

CREATE POLICY "Restrict task deletion"
ON public.tasks
AS RESTRICTIVE
FOR DELETE
TO public
USING (can_access_task(id));


DROP POLICY IF EXISTS "Restrict task updates"
ON public.tasks;

CREATE POLICY "Restrict task updates"
ON public.tasks
AS RESTRICTIVE
FOR UPDATE
TO public
USING (can_access_task(id))
WITH CHECK (can_access_task(id));


DROP POLICY IF EXISTS "Restrict task visibility"
ON public.tasks;

CREATE POLICY "Restrict task visibility"
ON public.tasks
AS RESTRICTIVE
FOR SELECT
TO public
USING (can_access_task(id));


-- ============================================================
-- 13. TEAM MEMBERSHIP POLICIES
-- ============================================================

DROP POLICY IF EXISTS "Allow team creators to add members"
ON public.team_members;

CREATE POLICY "Allow team creators to add members"
ON public.team_members
AS PERMISSIVE
FOR INSERT
TO authenticated
WITH CHECK (
    is_team_creator(team_id)
    AND user_id <> (SELECT auth.uid())
);


DROP POLICY IF EXISTS "Allow team creators to remove members"
ON public.team_members;

CREATE POLICY "Allow team creators to remove members"
ON public.team_members
AS PERMISSIVE
FOR DELETE
TO authenticated
USING (
    is_team_creator(team_id)
    AND user_id <> (SELECT auth.uid())
);


DROP POLICY IF EXISTS "Allow team members to view membership"
ON public.team_members;

CREATE POLICY "Allow team members to view membership"
ON public.team_members
AS PERMISSIVE
FOR SELECT
TO authenticated
USING (is_team_member(team_id));


DROP POLICY IF EXISTS "Restrict team membership additions"
ON public.team_members;

CREATE POLICY "Restrict team membership additions"
ON public.team_members
AS RESTRICTIVE
FOR INSERT
TO authenticated
WITH CHECK (
    is_team_creator(team_id)
    AND user_id <> (SELECT auth.uid())
);


DROP POLICY IF EXISTS "Restrict team membership removals"
ON public.team_members;

CREATE POLICY "Restrict team membership removals"
ON public.team_members
AS RESTRICTIVE
FOR DELETE
TO authenticated
USING (
    is_team_creator(team_id)
    AND user_id <> (SELECT auth.uid())
);


DROP POLICY IF EXISTS "Restrict team membership visibility"
ON public.team_members;

CREATE POLICY "Restrict team membership visibility"
ON public.team_members
AS RESTRICTIVE
FOR SELECT
TO authenticated
USING (is_team_member(team_id));


-- ============================================================
-- 14. TEAM POLICIES
-- ============================================================

DROP POLICY IF EXISTS "Allow authenticated users to create teams"
ON public.teams;

CREATE POLICY "Allow authenticated users to create teams"
ON public.teams
AS PERMISSIVE
FOR INSERT
TO authenticated
WITH CHECK (created_by = (SELECT auth.uid()));


DROP POLICY IF EXISTS "Allow team creators to delete teams"
ON public.teams;

CREATE POLICY "Allow team creators to delete teams"
ON public.teams
AS PERMISSIVE
FOR DELETE
TO authenticated
USING (is_team_creator(id));


DROP POLICY IF EXISTS "Allow team creators to update teams"
ON public.teams;

CREATE POLICY "Allow team creators to update teams"
ON public.teams
AS PERMISSIVE
FOR UPDATE
TO authenticated
USING (is_team_creator(id))
WITH CHECK (
    is_team_creator(id)
    AND created_by = (SELECT auth.uid())
);


DROP POLICY IF EXISTS "Allow team members to view teams"
ON public.teams;

CREATE POLICY "Allow team members to view teams"
ON public.teams
AS PERMISSIVE
FOR SELECT
TO authenticated
USING (
    is_team_member(id)
    OR created_by = (SELECT auth.uid())
);


DROP POLICY IF EXISTS "Restrict team creation"
ON public.teams;

CREATE POLICY "Restrict team creation"
ON public.teams
AS RESTRICTIVE
FOR INSERT
TO authenticated
WITH CHECK (created_by = (SELECT auth.uid()));


DROP POLICY IF EXISTS "Restrict team deletion"
ON public.teams;

CREATE POLICY "Restrict team deletion"
ON public.teams
AS RESTRICTIVE
FOR DELETE
TO authenticated
USING (is_team_creator(id));


DROP POLICY IF EXISTS "Restrict team updates"
ON public.teams;

CREATE POLICY "Restrict team updates"
ON public.teams
AS RESTRICTIVE
FOR UPDATE
TO authenticated
USING (is_team_creator(id))
WITH CHECK (
    is_team_creator(id)
    AND created_by = (SELECT auth.uid())
);


DROP POLICY IF EXISTS "Restrict team visibility"
ON public.teams;

CREATE POLICY "Restrict team visibility"
ON public.teams
AS RESTRICTIVE
FOR SELECT
TO authenticated
USING (
    is_team_member(id)
    OR created_by = (SELECT auth.uid())
);


-- ============================================================
-- 15. USER PROFILE POLICIES
-- ============================================================

DROP POLICY IF EXISTS "Authenticated users can view profiles"
ON public.users;

CREATE POLICY "Authenticated users can view profiles"
ON public.users
AS PERMISSIVE
FOR SELECT
TO authenticated
USING (true);


DROP POLICY IF EXISTS "Users can update their own profile"
ON public.users;

CREATE POLICY "Users can update their own profile"
ON public.users
AS PERMISSIVE
FOR UPDATE
TO authenticated
USING (id = (SELECT auth.uid()))
WITH CHECK (id = (SELECT auth.uid()));


-- ============================================================
-- END OF ROW LEVEL SECURITY MIGRATION
-- ============================================================
