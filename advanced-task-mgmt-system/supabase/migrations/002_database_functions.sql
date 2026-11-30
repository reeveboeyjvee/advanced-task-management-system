-- ============================================================
-- TaskHub - Database Functions
-- Migration: 002_database_functions.sql
--
-- Purpose:
-- Creates the 22 application-defined PostgreSQL functions
-- used by TaskHub.
--
-- Includes:
-- - Team membership and project access
-- - Task access and validation
-- - User profile synchronization
-- - Task assignment and ownership
-- - Notifications and deadline processing
-- - CSV and JSON import
-- - RLS auto-enable event-trigger function
--
-- This migration assumes 001_initial_schema.sql has been
-- applied successfully.
-- ============================================================


-- ============================================================
-- 1. TEAM MEMBERSHIP FUNCTIONS
-- ============================================================

CREATE OR REPLACE FUNCTION public.is_team_creator(
    p_team_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
    SELECT EXISTS (
        SELECT 1
        FROM public.teams t
        WHERE t.id = p_team_id
          AND t.created_by = (SELECT auth.uid())
    );
$function$;


CREATE OR REPLACE FUNCTION public.is_team_member(
    p_team_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
    SELECT EXISTS (
        SELECT 1
        FROM public.team_members tm
        WHERE tm.team_id = p_team_id
          AND tm.user_id = (SELECT auth.uid())
    );
$function$;


CREATE OR REPLACE FUNCTION public.add_team_creator_as_member()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
    INSERT INTO public.team_members (team_id, user_id)
    VALUES (NEW.id, NEW.created_by)
    ON CONFLICT (team_id, user_id) DO NOTHING;

    RETURN NEW;
END;
$function$;


-- ============================================================
-- 2. PROJECT AND TASK ACCESS FUNCTIONS
-- ============================================================

CREATE OR REPLACE FUNCTION public.can_access_project(
    p_project_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
    SELECT EXISTS (
        SELECT 1
        FROM public.projects p
        WHERE p.id = p_project_id
          AND (
              p.owner_id = (SELECT auth.uid())
              OR (
                  p.team_id IS NOT NULL
                  AND public.is_team_member(p.team_id)
              )
          )
    );
$function$;


CREATE OR REPLACE FUNCTION public.can_access_task(
    p_task_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
    SELECT EXISTS (
        SELECT 1
        FROM public.tasks t
        WHERE t.id = p_task_id
          AND (
              (
                  t.project_id IS NULL
                  AND (
                      t.created_by = (SELECT auth.uid())
                      OR t.assignee_id = (SELECT auth.uid())
                      OR EXISTS (
                          SELECT 1
                          FROM public.audit_logs al
                          WHERE al.entity = 'task'
                            AND al.entity_id = t.id
                            AND (
                                al.changes -> 'assignee_id' ->> 'old'
                                    = (SELECT auth.uid())::text
                                OR
                                al.changes -> 'assignee_id' ->> 'new'
                                    = (SELECT auth.uid())::text
                            )
                      )
                  )
              )
              OR (
                  t.project_id IS NOT NULL
                  AND public.can_access_project(t.project_id)
              )
          )
    );
$function$;


CREATE OR REPLACE FUNCTION public.can_manage_project(
    p_project_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
    SELECT public.can_access_project(p_project_id);
$function$;


-- ============================================================
-- 3. USER PROFILE FUNCTIONS
-- ============================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
    INSERT INTO public.users (id, name, email)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data ->> 'name', 'New User'),
        NEW.email
    );

    RETURN NEW;
END;
$function$;


CREATE OR REPLACE FUNCTION public.sync_user_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
    IF NEW.email IS DISTINCT FROM OLD.email THEN
        UPDATE public.users
        SET email = NEW.email
        WHERE id = NEW.id;
    END IF;

    RETURN NEW;
END;
$function$;


CREATE OR REPLACE FUNCTION public.get_user_avatar_colors()
RETURNS TABLE(user_id uuid, avatar_color text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
    SELECT
        au.id AS user_id,
        CASE
            WHEN (au.raw_user_meta_data ->> 'avatar_color') ~ '^#[0-9A-Fa-f]{6}$'
                THEN au.raw_user_meta_data ->> 'avatar_color'
            ELSE '#808080'
        END AS avatar_color
    FROM auth.users AS au
    WHERE auth.uid() IS NOT NULL;
$function$;


-- ============================================================
-- 4. PROJECT AND TEAM OWNERSHIP FUNCTIONS
-- ============================================================

CREATE OR REPLACE FUNCTION public.set_project_ownership()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
    -- Personal projects belong to the authenticated creator.
    IF NEW.team_id IS NULL THEN
        NEW.owner_id := (SELECT auth.uid());
    ELSE
        -- Team projects do not have an individual owner.
        NEW.owner_id := NULL;
    END IF;

    RETURN NEW;
END;
$function$;


CREATE OR REPLACE FUNCTION public.set_team_creator()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
    NEW.created_by := (SELECT auth.uid());
    RETURN NEW;
END;
$function$;


-- ============================================================
-- 5. TASK CREATOR AND ASSIGNEE VALIDATION
-- ============================================================

CREATE OR REPLACE FUNCTION public.prevent_task_creator_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO ''
AS $function$
BEGIN
    IF OLD.created_by IS DISTINCT FROM NEW.created_by
       AND NOT (
           NEW.created_by IS NULL
           AND (SELECT auth.uid()) IS NULL
       )
    THEN
        RAISE EXCEPTION 'Task creator cannot be changed.';
    END IF;

    RETURN NEW;
END;
$function$;


CREATE OR REPLACE FUNCTION public.validate_task_assignee()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
    v_user_id UUID;
    v_team_id UUID;
    v_team_creator_id UUID;
BEGIN
    -- Allow tasks without an assignee.
    IF NEW.assignee_id IS NULL THEN
        RETURN NEW;
    END IF;

    v_user_id := (SELECT auth.uid());

    -- Allow the automatic creator cleanup during account deletion.
    -- The existing task assignment and project must remain unchanged.
    IF TG_OP = 'UPDATE'
       AND v_user_id IS NULLgit diff --check -- supabase/migrations/002_database_functions.sql
       AND OLD.created_by IS NOT NULL
       AND NEW.created_by IS NULL
       AND NEW.assignee_id IS NOT DISTINCT FROM OLD.assignee_id
       AND NEW.project_id IS NOT DISTINCT FROM OLD.project_id
    THEN
        RETURN NEW;
    END IF;

    -- Reject assignments when there is no authenticated user.
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'An authenticated user is required to assign a task.';
    END IF;

    -- Tasks without a project can only be assigned to their creator.
    IF NEW.project_id IS NULL THEN
        IF NEW.assignee_id IS DISTINCT FROM v_user_id THEN
            RAISE EXCEPTION 'Standalone tasks can only be assigned to yourself.';
        END IF;

        RETURN NEW;
    END IF;

    -- Retrieve the project's team.
    SELECT p.team_id
    INTO v_team_id
    FROM public.projects p
    WHERE p.id = NEW.project_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'The selected project does not exist.';
    END IF;

    -- Personal projects can only be assigned to yourself.
    IF v_team_id IS NULL THEN
        IF NEW.assignee_id IS DISTINCT FROM v_user_id THEN
            RAISE EXCEPTION 'Personal project tasks can only be assigned to yourself.';
        END IF;

        RETURN NEW;
    END IF;

    -- Allow the team creator.
    SELECT t.created_by
    INTO v_team_creator_id
    FROM public.teams t
    WHERE t.id = v_team_id;

    IF NEW.assignee_id = v_team_creator_id THEN
        RETURN NEW;
    END IF;

    -- Otherwise, the assignee must belong to this specific team.
    IF NOT EXISTS (
        SELECT 1
        FROM public.team_members tm
        WHERE tm.team_id = v_team_id
          AND tm.user_id = NEW.assignee_id
    ) THEN
        RAISE EXCEPTION 'The assignee must be the team creator or a member of the selected project team.';
    END IF;

    RETURN NEW;
END;
$function$;


-- ============================================================
-- 6. STANDALONE TASK ASSIGNMENT AUDIT FUNCTION
-- ============================================================

CREATE OR REPLACE FUNCTION public.prevent_standalone_assignee_restrictions()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
    v_parent_id UUID;
    v_next_parent_id UUID;
    v_parent_title TEXT;
    v_parent_task_title TEXT;
    v_main_task_title TEXT;
    v_depth INTEGER := 0;
    v_visited_ids UUID[] := ARRAY[OLD.id];
BEGIN
    -- Record standalone task reassignment before the updated row
    -- is checked against the task access policies.
    IF OLD.project_id IS NULL
       AND OLD.assignee_id IS DISTINCT FROM NEW.assignee_id
       AND (SELECT auth.uid()) IS NOT NULL
    THEN
        -- Retrieve the task's parent hierarchy.
        v_parent_id := OLD.parent_task_id;

        WHILE v_parent_id IS NOT NULL
        LOOP
            -- Prevent infinite loops if invalid cyclic relationships exist.
            EXIT WHEN v_parent_id = ANY(v_visited_ids);

            SELECT title, parent_task_id
            INTO v_parent_title, v_next_parent_id
            FROM public.tasks
            WHERE id = v_parent_id;

            EXIT WHEN NOT FOUND;

            v_visited_ids := array_append(v_visited_ids, v_parent_id);

            -- The first ancestor is the immediate parent.
            IF v_depth = 0 THEN
                v_parent_task_title := v_parent_title;
            END IF;

            -- The last ancestor becomes the main task.
            v_main_task_title := v_parent_title;

            v_parent_id := v_next_parent_id;
            v_depth := v_depth + 1;
        END LOOP;

        INSERT INTO public.audit_logs (
            user_id,
            entity,
            entity_id,
            action,
            changes
        )
        VALUES (
            (SELECT auth.uid()),
            'task',
            OLD.id,
            'updated',
            jsonb_build_object(
                'assignee_id',
                jsonb_build_object(
                    'old', OLD.assignee_id,
                    'new', NEW.assignee_id
                ),
                'entity_name',
                jsonb_build_object(
                    'old', OLD.title,
                    'new', NEW.title
                ),
                'task_context',
                jsonb_build_object(
                    'old', NULL,
                    'new', jsonb_build_object(
                        'task_title', OLD.title,
                        'parent_task_title', v_parent_task_title,
                        'main_task_title', v_main_task_title
                    )
                )
            )
        );
    END IF;

    RETURN NEW;
END;
$function$;


-- ============================================================
-- 7. TASK DEPENDENCY VALIDATION
-- ============================================================

CREATE OR REPLACE FUNCTION public.validate_task_dependency()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    current_task RECORD;
    prerequisite_task RECORD;
BEGIN
    SELECT id, project_id, parent_task_id, archived_at, deleted_at
    INTO current_task
    FROM public.tasks
    WHERE id = NEW.task_id;

    SELECT id, project_id, parent_task_id, archived_at, deleted_at
    INTO prerequisite_task
    FROM public.tasks
    WHERE id = NEW.depends_on_task_id;

    IF current_task.id IS NULL OR prerequisite_task.id IS NULL THEN
        RAISE EXCEPTION 'Both tasks must exist.';
    END IF;

    IF current_task.parent_task_id IS NOT NULL
       OR prerequisite_task.parent_task_id IS NOT NULL THEN
        RAISE EXCEPTION 'Dependencies can only connect main tasks.';
    END IF;

    IF current_task.archived_at IS NOT NULL
       OR prerequisite_task.archived_at IS NOT NULL
       OR current_task.deleted_at IS NOT NULL
       OR prerequisite_task.deleted_at IS NOT NULL THEN
        RAISE EXCEPTION 'Dependencies can only connect active tasks.';
    END IF;

    IF current_task.project_id IS DISTINCT FROM prerequisite_task.project_id THEN
        RAISE EXCEPTION 'Tasks must belong to the same project to create a dependency.';
    END IF;

    RETURN NEW;
END;
$function$;


-- ============================================================
-- 8. TASK PROJECT AND SECTION REASSIGNMENT
-- ============================================================

CREATE OR REPLACE FUNCTION public.update_task_project_assignment(
    p_task_id uuid,
    p_project_id uuid,
    p_section_id uuid
)
RETURNS void
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
    parent_id UUID;
    parent_project_id UUID;
    parent_section_id UUID;
    new_team_id UUID;
    team_creator_id UUID;
    current_user_id UUID;
BEGIN
    current_user_id := auth.uid();

    -- Ensure a section belongs to the selected project.
    IF p_section_id IS NOT NULL THEN
        IF p_project_id IS NULL OR NOT EXISTS (
            SELECT 1
            FROM public.sections
            WHERE id = p_section_id
              AND project_id = p_project_id
        ) THEN
            RAISE EXCEPTION
                'The selected section does not belong to the selected project.';
        END IF;
    END IF;

    -- Retrieve the selected project's team.
    IF p_project_id IS NOT NULL THEN
        SELECT team_id
        INTO new_team_id
        FROM public.projects
        WHERE id = p_project_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Project not found.';
        END IF;

        IF new_team_id IS NOT NULL THEN
            SELECT created_by
            INTO team_creator_id
            FROM public.teams
            WHERE id = new_team_id;
        END IF;
    END IF;

    -- Ensure the task exists and is active.
    SELECT parent_task_id
    INTO parent_id
    FROM public.tasks
    WHERE id = p_task_id
      AND deleted_at IS NULL
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Task not found or already deleted.';
    END IF;

    -- A checklist item must retain its parent's project and section.
    IF parent_id IS NOT NULL THEN
        SELECT project_id, section_id
        INTO parent_project_id, parent_section_id
        FROM public.tasks
        WHERE id = parent_id;

        IF p_project_id IS DISTINCT FROM parent_project_id
           OR p_section_id IS DISTINCT FROM parent_section_id THEN
            RAISE EXCEPTION
                'A checklist item must use the same project and section as its parent.';
        END IF;
    END IF;

    -- Update the selected task and every descendant together.
    -- Also ensure each existing assignee is eligible for the new project.
    WITH RECURSIVE task_tree(id) AS (
        SELECT id
        FROM public.tasks
        WHERE id = p_task_id

        UNION

        SELECT child.id
        FROM public.tasks AS child
        INNER JOIN task_tree AS parent
            ON child.parent_task_id = parent.id
    )
    UPDATE public.tasks AS t
    SET
        project_id = p_project_id,
        section_id = p_section_id,
        assignee_id = CASE
            -- Keep unassigned tasks unassigned.
            WHEN t.assignee_id IS NULL THEN NULL

            -- Standalone and personal tasks can only retain
            -- the current user's assignment.
            WHEN new_team_id IS NULL THEN
                CASE
                    WHEN t.assignee_id = current_user_id
                        THEN t.assignee_id
                    ELSE current_user_id
                END

            -- Preserve an eligible team assignee.
            WHEN t.assignee_id = team_creator_id
                 OR EXISTS (
                    SELECT 1
                    FROM public.team_members AS tm
                    WHERE tm.team_id = new_team_id
                      AND tm.user_id = t.assignee_id
                 )
                THEN t.assignee_id

            -- Otherwise assign to the current user if eligible.
            WHEN current_user_id = team_creator_id
                 OR EXISTS (
                    SELECT 1
                    FROM public.team_members AS tm
                    WHERE tm.team_id = new_team_id
                      AND tm.user_id = current_user_id
                 )
                THEN current_user_id

            -- If the current user is not eligible, leave unassigned.
            ELSE NULL
        END
    WHERE t.id IN (SELECT id FROM task_tree);
END;
$function$;


-- ============================================================
-- 9. TASK NOTIFICATION FUNCTIONS
-- ============================================================

CREATE OR REPLACE FUNCTION public.notify_task_creation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
    v_actor_id UUID := auth.uid();
BEGIN
    -- Ignore tasks without an assignee.
    IF NEW.assignee_id IS NULL THEN
        RETURN NEW;
    END IF;

    -- Ignore unauthenticated actions.
    IF v_actor_id IS NULL THEN
        RETURN NEW;
    END IF;

    -- Do not notify the creator when assigning a task to themselves.
    IF NEW.assignee_id = v_actor_id THEN
        RETURN NEW;
    END IF;

    -- Ignore archived or deleted tasks.
    IF NEW.archived_at IS NOT NULL
       OR NEW.deleted_at IS NOT NULL THEN
        RETURN NEW;
    END IF;

    -- Create a notification for the assigned user.
    INSERT INTO public.notifications (
        user_id,
        actor_id,
        type,
        title,
        message,
        entity,
        entity_id
    )
    SELECT
        NEW.assignee_id,
        v_actor_id,
        'task_assigned',
        'New task assigned',
        NEW.title || ' was assigned to you.',
        'task',
        NEW.id
    WHERE NOT EXISTS (
        SELECT 1
        FROM public.notifications n
        WHERE n.user_id = NEW.assignee_id
          AND n.actor_id = v_actor_id
          AND n.type = 'task_assigned'
          AND n.entity = 'task'
          AND n.entity_id = NEW.id
          AND n.created_at >= now() - INTERVAL '30 seconds'
    );

    RETURN NEW;
END;
$function$;


CREATE OR REPLACE FUNCTION public.notify_task_event_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
    v_actor_id UUID := auth.uid();
    v_recipient_id UUID;
    v_type TEXT;
    v_title TEXT;
    v_message TEXT;
BEGIN
    -- Only process changes made by authenticated users.
    IF v_actor_id IS NULL THEN
        RETURN NEW;
    END IF;

    -- Ignore deleted or archived tasks.
    IF NEW.deleted_at IS NOT NULL OR NEW.archived_at IS NOT NULL THEN
        RETURN NEW;
    END IF;

    v_recipient_id := NEW.assignee_id;

    -- No recipient, or actor is the recipient.
    IF v_recipient_id IS NULL OR v_recipient_id = v_actor_id THEN
        RETURN NEW;
    END IF;

    -- 1. Assignment and reassignment.
    IF OLD.assignee_id IS DISTINCT FROM NEW.assignee_id
       AND NEW.assignee_id IS NOT NULL THEN

        IF OLD.assignee_id IS NULL THEN
            v_type := 'task_assigned';
            v_title := 'New task assigned';
            v_message := NEW.title || ' was assigned to you.';
        ELSE
            v_type := 'task_reassigned';
            v_title := 'Task reassigned to you';
            v_message := NEW.title || ' was reassigned to you.';
        END IF;

        INSERT INTO public.notifications (
            user_id, actor_id, type, title,
            message, entity, entity_id
        )
        SELECT
            v_recipient_id, v_actor_id, v_type, v_title,
            v_message, 'task', NEW.id
        WHERE NOT EXISTS (
            SELECT 1
            FROM public.notifications n
            WHERE n.user_id = v_recipient_id
              AND n.actor_id = v_actor_id
              AND n.type = v_type
              AND n.entity = 'task'
              AND n.entity_id = NEW.id
              AND n.message = v_message
              AND n.created_at >= now() - INTERVAL '30 seconds'
        );
    END IF;

    -- 2. Status changes.
    IF OLD.status IS DISTINCT FROM NEW.status THEN

        v_type := 'task_status_changed';
        v_title := 'Task status changed';
        v_message := NEW.title || ' changed from '
            || OLD.status || ' to ' || NEW.status || '.';

        INSERT INTO public.notifications (
            user_id, actor_id, type, title,
            message, entity, entity_id
        )
        SELECT
            v_recipient_id, v_actor_id, v_type, v_title,
            v_message, 'task', NEW.id
        WHERE NOT EXISTS (
            SELECT 1
            FROM public.notifications n
            WHERE n.user_id = v_recipient_id
              AND n.actor_id = v_actor_id
              AND n.type = v_type
              AND n.entity = 'task'
              AND n.entity_id = NEW.id
              AND n.message = v_message
              AND n.created_at >= now() - INTERVAL '30 seconds'
        );
    END IF;

    -- 3. Due-date changes.
    IF OLD.due_date IS DISTINCT FROM NEW.due_date THEN

        v_type := 'task_due_date_changed';
        v_title := 'Task due date changed';
        v_message := NEW.title || ' due date changed from '
            || COALESCE(OLD.due_date::TEXT, 'No due date')
            || ' to '
            || COALESCE(NEW.due_date::TEXT, 'No due date')
            || '.';

        INSERT INTO public.notifications (
            user_id, actor_id, type, title,
            message, entity, entity_id
        )
        SELECT
            v_recipient_id, v_actor_id, v_type, v_title,
            v_message, 'task', NEW.id
        WHERE NOT EXISTS (
            SELECT 1
            FROM public.notifications n
            WHERE n.user_id = v_recipient_id
              AND n.actor_id = v_actor_id
              AND n.type = v_type
              AND n.entity = 'task'
              AND n.entity_id = NEW.id
              AND n.message = v_message
              AND n.created_at >= now() - INTERVAL '30 seconds'
        );
    END IF;

    RETURN NEW;
END;
$function$;


-- ============================================================
-- 10. TASK DEADLINE NOTIFICATION PROCESSING
-- ============================================================

CREATE OR REPLACE FUNCTION public.process_task_deadline_notifications()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
    v_now timestamptz := pg_catalog.now();
BEGIN
    -- Prevent overlapping executions.
    PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended('process_task_deadline_notifications', 0)
    );

    -- 7-day reminder (within one hour of the 7-day mark).
    INSERT INTO public.notifications (
        user_id, actor_id, type, title, message, entity, entity_id
    )
    SELECT
        t.assignee_id,
        NULL,
        'due_soon',
        'Due in 7 days: ' || t.title,
        'Reminder: 7 days before deadline. Deadline: '
            || pg_catalog.to_char(t.due_date AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI')
            || ' UTC',
        'task',
        t.id
    FROM public.tasks t
    WHERE t.due_date > v_now + INTERVAL '7 days' - INTERVAL '1 hour'
      AND t.due_date <= v_now + INTERVAL '7 days'
      AND t.status <> 'Done'
      AND t.assignee_id IS NOT NULL
      AND t.archived_at IS NULL
      AND t.deleted_at IS NULL
      AND NOT EXISTS (
          SELECT 1
          FROM public.notifications n
          WHERE n.user_id = t.assignee_id
            AND n.actor_id IS NULL
            AND n.type = 'due_soon'
            AND n.entity = 'task'
            AND n.entity_id = t.id
            AND n.message =
                'Reminder: 7 days before deadline. Deadline: '
                || pg_catalog.to_char(t.due_date AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI')
                || ' UTC'
      );

    -- 3-day reminder.
    INSERT INTO public.notifications (
        user_id, actor_id, type, title, message, entity, entity_id
    )
    SELECT
        t.assignee_id,
        NULL,
        'due_soon',
        'Due in 3 days: ' || t.title,
        'Reminder: 3 days before deadline. Deadline: '
            || pg_catalog.to_char(t.due_date AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI')
            || ' UTC',
        'task',
        t.id
    FROM public.tasks t
    WHERE t.due_date > v_now + INTERVAL '3 days' - INTERVAL '1 hour'
      AND t.due_date <= v_now + INTERVAL '3 days'
      AND t.status <> 'Done'
      AND t.assignee_id IS NOT NULL
      AND t.archived_at IS NULL
      AND t.deleted_at IS NULL
      AND NOT EXISTS (
          SELECT 1
          FROM public.notifications n
          WHERE n.user_id = t.assignee_id
            AND n.actor_id IS NULL
            AND n.type = 'due_soon'
            AND n.entity = 'task'
            AND n.entity_id = t.id
            AND n.message =
                'Reminder: 3 days before deadline. Deadline: '
                || pg_catalog.to_char(t.due_date AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI')
                || ' UTC'
      );

    -- 1-day reminder.
    INSERT INTO public.notifications (
        user_id, actor_id, type, title, message, entity, entity_id
    )
    SELECT
        t.assignee_id,
        NULL,
        'due_soon',
        'Due in 1 day: ' || t.title,
        'Reminder: 1 day before deadline. Deadline: '
            || pg_catalog.to_char(t.due_date AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI')
            || ' UTC',
        'task',
        t.id
    FROM public.tasks t
    WHERE t.due_date > v_now + INTERVAL '1 day' - INTERVAL '1 hour'
      AND t.due_date <= v_now + INTERVAL '1 day'
      AND t.status <> 'Done'
      AND t.assignee_id IS NOT NULL
      AND t.archived_at IS NULL
      AND t.deleted_at IS NULL
      AND NOT EXISTS (
          SELECT 1
          FROM public.notifications n
          WHERE n.user_id = t.assignee_id
            AND n.actor_id IS NULL
            AND n.type = 'due_soon'
            AND n.entity = 'task'
            AND n.entity_id = t.id
            AND n.message =
                'Reminder: 1 day before deadline. Deadline: '
                || pg_catalog.to_char(t.due_date AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI')
                || ' UTC'
      );

    -- Overdue notification.
    INSERT INTO public.notifications (
        user_id, actor_id, type, title, message, entity, entity_id
    )
    SELECT
        t.assignee_id,
        NULL,
        'overdue',
        'Task overdue: ' || t.title,
        'This task passed its deadline: '
            || pg_catalog.to_char(t.due_date AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI')
            || ' UTC',
        'task',
        t.id
    FROM public.tasks t
    WHERE t.due_date <= v_now
      AND t.status <> 'Done'
      AND t.assignee_id IS NOT NULL
      AND t.archived_at IS NULL
      AND t.deleted_at IS NULL
      AND NOT EXISTS (
          SELECT 1
          FROM public.notifications n
          WHERE n.user_id = t.assignee_id
            AND n.actor_id IS NULL
            AND n.type = 'overdue'
            AND n.entity = 'task'
            AND n.entity_id = t.id
            AND n.message =
                'This task passed its deadline: '
                || pg_catalog.to_char(t.due_date AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI')
                || ' UTC'
      );
END;
$function$;


-- ============================================================
-- 11. CSV TASK IMPORT
-- ============================================================

CREATE OR REPLACE FUNCTION public.import_csv_tasks(
    p_import_data jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
    v_task_count INTEGER;
    v_task_tag_count INTEGER;
    v_dependency_count INTEGER;
BEGIN
    -- Ensure the user is authenticated.
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required.';
    END IF;

    -- Validate the import structure.
    IF jsonb_typeof(p_import_data->'tasks') IS DISTINCT FROM 'array'
       OR jsonb_typeof(p_import_data->'task_tags') IS DISTINCT FROM 'array'
       OR jsonb_typeof(p_import_data->'task_dependencies') IS DISTINCT FROM 'array'
    THEN
        RAISE EXCEPTION 'Invalid CSV import data structure.';
    END IF;

    -- Reject missing task IDs.
    IF EXISTS (
        SELECT 1
        FROM jsonb_to_recordset(p_import_data->'tasks')
        AS t(id UUID)
        WHERE t.id IS NULL
    ) THEN
        RAISE EXCEPTION 'Every imported task must have an ID.';
    END IF;

    -- Reject duplicate task IDs within the import.
    IF EXISTS (
        SELECT id
        FROM jsonb_to_recordset(p_import_data->'tasks')
        AS t(id UUID)
        GROUP BY id
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION 'Duplicate task IDs found in CSV import.';
    END IF;

    -- Reject task IDs that already exist.
    IF EXISTS (
        SELECT 1
        FROM jsonb_to_recordset(p_import_data->'tasks')
        AS t(id UUID)
        JOIN public.tasks existing ON existing.id = t.id
    ) THEN
        RAISE EXCEPTION 'One or more task IDs already exist.';
    END IF;

    -- Verify referenced projects exist.
    IF EXISTS (
        SELECT 1
        FROM jsonb_to_recordset(p_import_data->'tasks')
        AS t(project_id UUID)
        WHERE t.project_id IS NOT NULL
          AND NOT EXISTS (
              SELECT 1
              FROM public.projects p
              WHERE p.id = t.project_id
          )
    ) THEN
        RAISE EXCEPTION 'One or more referenced projects do not exist.';
    END IF;

    -- Verify referenced sections exist and belong to their projects.
    IF EXISTS (
        SELECT 1
        FROM jsonb_to_recordset(p_import_data->'tasks')
        AS t(project_id UUID, section_id UUID)
        LEFT JOIN public.sections s ON s.id = t.section_id
        WHERE t.section_id IS NOT NULL
          AND (
              s.id IS NULL
              OR s.project_id IS DISTINCT FROM t.project_id
          )
    ) THEN
        RAISE EXCEPTION 'One or more sections are invalid or belong to a different project.';
    END IF;

    -- Verify referenced assignees exist.
    IF EXISTS (
        SELECT 1
        FROM jsonb_to_recordset(p_import_data->'tasks')
        AS t(assignee_id UUID)
        WHERE t.assignee_id IS NOT NULL
          AND NOT EXISTS (
              SELECT 1
              FROM public.users u
              WHERE u.id = t.assignee_id
          )
    ) THEN
        RAISE EXCEPTION 'One or more referenced users do not exist.';
    END IF;

    -- Verify every parent task is included in this import.
    IF EXISTS (
        SELECT 1
        FROM jsonb_to_recordset(p_import_data->'tasks')
        AS t(id UUID, parent_task_id UUID)
        WHERE t.parent_task_id IS NOT NULL
          AND NOT EXISTS (
              SELECT 1
              FROM jsonb_to_recordset(p_import_data->'tasks')
              AS parent(id UUID)
              WHERE parent.id = t.parent_task_id
          )
    ) THEN
        RAISE EXCEPTION 'One or more parent tasks are missing from the CSV import.';
    END IF;

    -- Reject tasks that are their own parents.
    IF EXISTS (
        SELECT 1
        FROM jsonb_to_recordset(p_import_data->'tasks')
        AS t(id UUID, parent_task_id UUID)
        WHERE t.id = t.parent_task_id
    ) THEN
        RAISE EXCEPTION 'A task cannot be its own parent.';
    END IF;

    -- Verify referenced tags exist.
    IF EXISTS (
        SELECT 1
        FROM jsonb_to_recordset(p_import_data->'task_tags')
        AS tt(task_id UUID, tag_id UUID)
        WHERE NOT EXISTS (
            SELECT 1
            FROM public.tags tag
            WHERE tag.id = tt.tag_id
        )
    ) THEN
        RAISE EXCEPTION 'One or more referenced tags do not exist.';
    END IF;

    -- Verify task-tag assignments reference imported tasks.
    IF EXISTS (
        SELECT 1
        FROM jsonb_to_recordset(p_import_data->'task_tags')
        AS tt(task_id UUID, tag_id UUID)
        WHERE NOT EXISTS (
            SELECT 1
            FROM jsonb_to_recordset(p_import_data->'tasks')
            AS t(id UUID)
            WHERE t.id = tt.task_id
        )
    ) THEN
        RAISE EXCEPTION 'A tag assignment references a task outside the import.';
    END IF;

    -- Verify dependency references.
    IF EXISTS (
        SELECT 1
        FROM jsonb_to_recordset(p_import_data->'task_dependencies')
        AS d(task_id UUID, depends_on_task_id UUID)
        WHERE NOT EXISTS (
            SELECT 1
            FROM jsonb_to_recordset(p_import_data->'tasks')
            AS t(id UUID)
            WHERE t.id = d.task_id
        )
        OR NOT EXISTS (
            SELECT 1
            FROM jsonb_to_recordset(p_import_data->'tasks')
            AS t(id UUID)
            WHERE t.id = d.depends_on_task_id
        )
        OR d.task_id = d.depends_on_task_id
    ) THEN
        RAISE EXCEPTION 'One or more task dependencies are invalid.';
    END IF;

    -- Reject duplicate task-tag assignments.
    IF EXISTS (
        SELECT task_id, tag_id
        FROM jsonb_to_recordset(p_import_data->'task_tags')
        AS tt(task_id UUID, tag_id UUID)
        GROUP BY task_id, tag_id
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION 'Duplicate task-tag assignments found.';
    END IF;

    -- Reject duplicate dependencies.
    IF EXISTS (
        SELECT task_id, depends_on_task_id
        FROM jsonb_to_recordset(p_import_data->'task_dependencies')
        AS d(task_id UUID, depends_on_task_id UUID)
        GROUP BY task_id, depends_on_task_id
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION 'Duplicate task dependencies found.';
    END IF;

    -- Insert tasks first without parent relationships.
    INSERT INTO public.tasks (
        id,
        project_id,
        section_id,
        parent_task_id,
        assignee_id,
        title,
        description,
        priority,
        status,
        start_date,
        due_date,
        recurrence,
        created_at,
        updated_at,
        archived_at,
        deleted_at
    )
    SELECT
        t.id,
        t.project_id,
        t.section_id,
        NULL,
        t.assignee_id,
        t.title,
        t.description,
        t.priority,
        t.status,
        t.start_date,
        t.due_date,
        t.recurrence,
        t.created_at,
        t.updated_at,
        t.archived_at,
        t.deleted_at
    FROM jsonb_to_recordset(p_import_data->'tasks') AS t(
        id UUID,
        project_id UUID,
        section_id UUID,
        parent_task_id UUID,
        assignee_id UUID,
        title TEXT,
        description TEXT,
        priority TEXT,
        status TEXT,
        start_date TIMESTAMPTZ,
        due_date TIMESTAMPTZ,
        recurrence TEXT,
        created_at TIMESTAMPTZ,
        updated_at TIMESTAMPTZ,
        archived_at TIMESTAMPTZ,
        deleted_at TIMESTAMPTZ
    );

    GET DIAGNOSTICS v_task_count = ROW_COUNT;

    -- Restore parent-task relationships after all tasks exist.
    UPDATE public.tasks AS target
    SET parent_task_id = source.parent_task_id
    FROM jsonb_to_recordset(p_import_data->'tasks') AS source(
        id UUID,
        parent_task_id UUID
    )
    WHERE target.id = source.id
      AND source.parent_task_id IS NOT NULL;

    -- Insert task-tag assignments.
    INSERT INTO public.task_tags (task_id, tag_id)
    SELECT tt.task_id, tt.tag_id
    FROM jsonb_to_recordset(p_import_data->'task_tags') AS tt(
        task_id UUID,
        tag_id UUID
    );

    GET DIAGNOSTICS v_task_tag_count = ROW_COUNT;

    -- Insert task dependencies.
    INSERT INTO public.task_dependencies (
        task_id,
        depends_on_task_id
    )
    SELECT d.task_id, d.depends_on_task_id
    FROM jsonb_to_recordset(p_import_data->'task_dependencies') AS d(
        task_id UUID,
        depends_on_task_id UUID
    );

    GET DIAGNOSTICS v_dependency_count = ROW_COUNT;

    -- Return import counts.
    RETURN jsonb_build_object(
        'success', TRUE,
        'tasks', v_task_count,
        'taskTags', v_task_tag_count,
        'taskDependencies', v_dependency_count
    );
END;
$function$;


-- ============================================================
-- 12. JSON PROJECT DATA IMPORT
-- ============================================================

CREATE OR REPLACE FUNCTION public.import_project_data(
    p_export_data jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
    v_projects INTEGER := 0;
    v_sections INTEGER := 0;
    v_tags INTEGER := 0;
    v_tasks INTEGER := 0;
    v_task_tags INTEGER := 0;
    v_dependencies INTEGER := 0;
BEGIN
    -- Only authenticated users can import data.
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication is required to import data.';
    END IF;

    -- Validate the export format and required arrays.
    IF p_export_data IS NULL
       OR p_export_data->>'format' IS DISTINCT FROM 'advanced-task-management-system'
       OR p_export_data->>'version' IS DISTINCT FROM '1'
       OR jsonb_typeof(p_export_data #> '{data,projects}') IS DISTINCT FROM 'array'
       OR jsonb_typeof(p_export_data #> '{data,sections}') IS DISTINCT FROM 'array'
       OR jsonb_typeof(p_export_data #> '{data,tasks}') IS DISTINCT FROM 'array'
       OR jsonb_typeof(p_export_data #> '{data,tags}') IS DISTINCT FROM 'array'
       OR jsonb_typeof(p_export_data #> '{data,taskTags}') IS DISTINCT FROM 'array'
       OR jsonb_typeof(p_export_data #> '{data,taskDependencies}') IS DISTINCT FROM 'array'
    THEN
        RAISE EXCEPTION 'Invalid import data structure.';
    END IF;

    -- Reject existing project IDs.
    IF EXISTS (
        SELECT 1
        FROM jsonb_to_recordset(p_export_data #> '{data,projects}')
            AS x(id UUID)
        INNER JOIN public.projects p ON p.id = x.id
    ) THEN
        RAISE EXCEPTION 'Import rejected: one or more project IDs already exist.';
    END IF;

    -- Reject existing section IDs.
    IF EXISTS (
        SELECT 1
        FROM jsonb_to_recordset(p_export_data #> '{data,sections}')
            AS x(id UUID)
        INNER JOIN public.sections s ON s.id = x.id
    ) THEN
        RAISE EXCEPTION 'Import rejected: one or more section IDs already exist.';
    END IF;

    -- Reject existing tag IDs.
    IF EXISTS (
        SELECT 1
        FROM jsonb_to_recordset(p_export_data #> '{data,tags}')
            AS x(id UUID)
        INNER JOIN public.tags t ON t.id = x.id
    ) THEN
        RAISE EXCEPTION 'Import rejected: one or more tag IDs already exist.';
    END IF;

    -- Reject existing task IDs.
    IF EXISTS (
        SELECT 1
        FROM jsonb_to_recordset(p_export_data #> '{data,tasks}')
            AS x(id UUID)
        INNER JOIN public.tasks t ON t.id = x.id
    ) THEN
        RAISE EXCEPTION 'Import rejected: one or more task IDs already exist.';
    END IF;

    -- Reject existing dependency IDs.
    IF EXISTS (
        SELECT 1
        FROM jsonb_to_recordset(p_export_data #> '{data,taskDependencies}')
            AS x(id UUID)
        INNER JOIN public.task_dependencies d ON d.id = x.id
    ) THEN
        RAISE EXCEPTION 'Import rejected: one or more dependency IDs already exist.';
    END IF;

    -- Insert projects first.
    INSERT INTO public.projects (
        id, name, description, color,
        start_date, end_date, archived_at
    )
    SELECT
        id, name, description, color,
        start_date, end_date, archived_at
    FROM jsonb_to_recordset(p_export_data #> '{data,projects}')
        AS x(
            id UUID,
            name TEXT,
            description TEXT,
            color TEXT,
            start_date DATE,
            end_date DATE,
            archived_at TIMESTAMPTZ
        );

    GET DIAGNOSTICS v_projects = ROW_COUNT;

    -- Insert sections after their projects.
    INSERT INTO public.sections (
        id, project_id, name, position
    )
    SELECT
        id, project_id, name, position
    FROM jsonb_to_recordset(p_export_data #> '{data,sections}')
        AS x(
            id UUID,
            project_id UUID,
            name TEXT,
            position INTEGER
        );

    GET DIAGNOSTICS v_sections = ROW_COUNT;

    -- Insert tags.
    INSERT INTO public.tags (
        id, name, color
    )
    SELECT
        id, name, color
    FROM jsonb_to_recordset(p_export_data #> '{data,tags}')
        AS x(
            id UUID,
            name TEXT,
            color TEXT
        );

    GET DIAGNOSTICS v_tags = ROW_COUNT;

    -- Insert tasks without self-referencing relationships first.
    -- This allows tasks to be imported regardless of their JSON order.
    INSERT INTO public.tasks (
        id,
        project_id,
        section_id,
        parent_task_id,
        assignee_id,
        title,
        description,
        priority,
        status,
        start_date,
        due_date,
        recurrence,
        recurrence_source_id,
        created_at,
        updated_at,
        archived_at,
        deleted_at,
        position
    )
    SELECT
        id,
        project_id,
        section_id,
        NULL,
        assignee_id,
        title,
        description,
        priority,
        status,
        start_date,
        due_date,
        recurrence,
        NULL,
        created_at,
        updated_at,
        archived_at,
        deleted_at,
        position
    FROM jsonb_to_recordset(p_export_data #> '{data,tasks}')
        AS x(
            id UUID,
            project_id UUID,
            section_id UUID,
            parent_task_id UUID,
            assignee_id UUID,
            title TEXT,
            description TEXT,
            priority TEXT,
            status TEXT,
            start_date TIMESTAMPTZ,
            due_date TIMESTAMPTZ,
            recurrence TEXT,
            recurrence_source_id UUID,
            created_at TIMESTAMPTZ,
            updated_at TIMESTAMPTZ,
            archived_at TIMESTAMPTZ,
            deleted_at TIMESTAMPTZ,
            position DOUBLE PRECISION
        );

    GET DIAGNOSTICS v_tasks = ROW_COUNT;

    -- Restore parent-task and recurrence relationships
    -- after every task ID exists in the database.
    UPDATE public.tasks AS target
    SET
        parent_task_id = source.parent_task_id,
        recurrence_source_id = source.recurrence_source_id
    FROM jsonb_to_recordset(p_export_data #> '{data,tasks}')
        AS source(
            id UUID,
            parent_task_id UUID,
            recurrence_source_id UUID
        )
    WHERE target.id = source.id;

    -- Restore task-tag relationships.
    INSERT INTO public.task_tags (
        task_id, tag_id
    )
    SELECT
        task_id, tag_id
    FROM jsonb_to_recordset(p_export_data #> '{data,taskTags}')
        AS x(
            task_id UUID,
            tag_id UUID
        );

    GET DIAGNOSTICS v_task_tags = ROW_COUNT;

    -- Restore task dependencies.
    INSERT INTO public.task_dependencies (
        id, task_id, depends_on_task_id
    )
    SELECT
        id, task_id, depends_on_task_id
    FROM jsonb_to_recordset(p_export_data #> '{data,taskDependencies}')
        AS x(
            id UUID,
            task_id UUID,
            depends_on_task_id UUID
        );

    GET DIAGNOSTICS v_dependencies = ROW_COUNT;

    -- Return the number of records imported.
    RETURN jsonb_build_object(
        'success', TRUE,
        'projects', v_projects,
        'sections', v_sections,
        'tags', v_tags,
        'tasks', v_tasks,
        'taskTags', v_task_tags,
        'taskDependencies', v_dependencies
    );
END;
$function$;


-- ============================================================
-- 13. RLS AUTO-ENABLE EVENT-TRIGGER FUNCTION
-- ============================================================

CREATE OR REPLACE FUNCTION public.rls_auto_enable()
RETURNS event_trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  cmd record;
  tbl name;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL
        AND cmd.schema_name IN ('public')
        AND cmd.schema_name NOT IN ('pg_catalog','information_schema')
        AND cmd.schema_name NOT LIKE 'pg_toast%'
        AND cmd.schema_name NOT LIKE 'pg_temp%'
     THEN
      BEGIN
        SELECT c.relname
        INTO tbl
        FROM pg_catalog.pg_class c
        WHERE c.oid = cmd.objid;

        EXECUTE format(
            'alter table if exists %I.%I enable row level security',
            cmd.schema_name,
            tbl
        );

        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)',
            cmd.object_identity,
            cmd.schema_name;
     END IF;
  END LOOP;
END;
$function$;


-- ============================================================
-- END OF DATABASE FUNCTIONS MIGRATION
-- ============================================================
