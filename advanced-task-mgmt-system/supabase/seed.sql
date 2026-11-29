-- ============================================================
-- TaskHub - Seed Data
-- Deliverable 4: Realistic sample projects, tasks, and dependencies
--
-- Purpose:
-- Provides fictional sample data for demonstrating TaskHub.
--
-- Note:
-- Uses predefined UUIDs for consistent sample records.
-- Run this seed script once on a database without these records.
--
-- Before running:
-- Set seed_owner_email to an existing user's email.
-- ============================================================

BEGIN;  

DO $$
DECLARE
    seed_owner_id UUID;
    seed_owner_email TEXT := 'your-existing-supabase-user@example.com';
BEGIN

    SELECT id
    INTO seed_owner_id
    FROM public.users
    WHERE email = seed_owner_email;

    IF seed_owner_id IS NULL THEN
        RAISE EXCEPTION
            'Seed owner not found. Check that the specified email belongs to an existing user.';
    END IF;

    -- Set the authenticated user context for this transaction.
    PERFORM set_config(
        'request.jwt.claim.sub',
        seed_owner_id::TEXT,
        TRUE
    );

    PERFORM set_config(
        'request.jwt.claims',
        jsonb_build_object('sub', seed_owner_id::TEXT)::TEXT,
        TRUE
    );

    -- Apply authenticated database role for the seed inserts.
    SET LOCAL ROLE authenticated;

    -- Confirm the authenticated user context.
    IF auth.uid() IS DISTINCT FROM seed_owner_id THEN
        RAISE EXCEPTION
            'Authenticated user context could not be established.';
    END IF;

    -- ========================================================
    -- 1. Sample Projects
    -- ========================================================

    INSERT INTO public.projects (
        id,
        name,
        description,
        color,
        start_date,
        end_date,
        owner_id,
        team_id
    )
    VALUES
    (
        '10000000-0000-4000-8000-000000000001',
        'Website Redesign',
        'Redesign the company website to improve usability, accessibility, and visual consistency.',
        '#6366F1',
        '2026-11-01',
        '2026-12-31',
        seed_owner_id,
        NULL
    ),
    (
        '10000000-0000-4000-8000-000000000002',
        'Product Launch',
        'Plan and coordinate the launch of a new productivity application.',
        '#14B8A6',
        '2026-11-15',
        '2027-01-31',
        seed_owner_id,
        NULL
    );


    -- ========================================================
    -- 2. Project Sections
    -- ========================================================

    INSERT INTO public.sections (
        id,
        project_id,
        name,
        position
    )
    VALUES
    (
        '20000000-0000-4000-8000-000000000001',
        '10000000-0000-4000-8000-000000000001',
        'Planning',
        0
    ),
    (
        '20000000-0000-4000-8000-000000000002',
        '10000000-0000-4000-8000-000000000001',
        'Design',
        1
    ),
    (
        '20000000-0000-4000-8000-000000000003',
        '10000000-0000-4000-8000-000000000001',
        'Development',
        2
    ),
    (
        '20000000-0000-4000-8000-000000000004',
        '10000000-0000-4000-8000-000000000002',
        'Preparation',
        0
    ),
    (
        '20000000-0000-4000-8000-000000000005',
        '10000000-0000-4000-8000-000000000002',
        'Launch',
        1
    );

    -- ========================================================
    -- 3. Sample Tasks
    -- ========================================================

    INSERT INTO public.tasks (
        id,
        project_id,
        section_id,
        title,
        description,
        priority,
        status,
        start_date,
        due_date,
        position,
        created_by
    )
    VALUES

    -- Website Redesign: Planning
    (
        '30000000-0000-4000-8000-000000000001',
        '10000000-0000-4000-8000-000000000001',
        '20000000-0000-4000-8000-000000000001',
        'Gather website requirements',
        'Document business goals, user needs, and website requirements.',
        'High',
        'Done',
        '2026-11-01T09:00:00Z',
        '2026-11-05T17:00:00Z',
        1,
        seed_owner_id
    ),
    (
        '30000000-0000-4000-8000-000000000002',
        '10000000-0000-4000-8000-000000000001',
        '20000000-0000-4000-8000-000000000001',
        'Review existing website content',
        'Identify outdated pages and content that requires revision.',
        'Medium',
        'In Review',
        '2026-11-06T09:00:00Z',
        '2026-12-02T17:00:00Z',
        2,
        seed_owner_id
    ),

    -- Website Redesign: Design
    (
        '30000000-0000-4000-8000-000000000003',
        '10000000-0000-4000-8000-000000000001',
        '20000000-0000-4000-8000-000000000002',
        'Create website wireframes',
        'Prepare wireframes for the homepage and key website pages.',
        'High',
        'In Progress',
        '2026-11-10T09:00:00Z',
        '2026-12-05T17:00:00Z',
        1,
        seed_owner_id
    ),
    (
        '30000000-0000-4000-8000-000000000004',
        '10000000-0000-4000-8000-000000000001',
        '20000000-0000-4000-8000-000000000002',
        'Prepare visual design system',
        'Define colors, typography, spacing, and reusable interface components.',
        'Medium',
        'To Do',
        '2026-12-01T09:00:00Z',
        '2026-12-10T17:00:00Z',
        2,
        seed_owner_id
    ),

    -- Website Redesign: Development
    (
        '30000000-0000-4000-8000-000000000005',
        '10000000-0000-4000-8000-000000000001',
        '20000000-0000-4000-8000-000000000003',
        'Implement responsive homepage',
        'Develop the homepage layout for desktop, tablet, and mobile screens.',
        'Urgent',
        'Backlog',
        '2026-12-08T09:00:00Z',
        '2026-12-20T17:00:00Z',
        1,
        seed_owner_id
    ),

    -- Product Launch: Preparation
    (
        '30000000-0000-4000-8000-000000000006',
        '10000000-0000-4000-8000-000000000002',
        '20000000-0000-4000-8000-000000000004',
        'Define product launch objectives',
        'Establish launch goals, success metrics, and target audience.',
        'High',
        'Done',
        '2026-11-15T09:00:00Z',
        '2026-11-20T17:00:00Z',
        1,
        seed_owner_id
    ),
    (
        '30000000-0000-4000-8000-000000000007',
        '10000000-0000-4000-8000-000000000002',
        '20000000-0000-4000-8000-000000000004',
        'Prepare product documentation',
        'Write user guidance and product documentation for the launch.',
        'Medium',
        'In Progress',
        '2026-11-21T09:00:00Z',
        '2026-12-15T17:00:00Z',
        2,
        seed_owner_id
    ),
    (
        '30000000-0000-4000-8000-000000000008',
        '10000000-0000-4000-8000-000000000002',
        '20000000-0000-4000-8000-000000000004',
        'Complete launch checklist',
        'Review technical, operational, and marketing launch requirements.',
        'High',
        'To Do',
        '2026-12-10T09:00:00Z',
        '2027-01-10T17:00:00Z',
        3,
        seed_owner_id
    ),

    -- Product Launch: Launch
    (
        '30000000-0000-4000-8000-000000000009',
        '10000000-0000-4000-8000-000000000002',
        '20000000-0000-4000-8000-000000000005',
        'Publish product announcement',
        'Publish the official product announcement across selected channels.',
        'Urgent',
        'Backlog',
        '2027-01-15T09:00:00Z',
        '2027-01-20T17:00:00Z',
        1,
        seed_owner_id
    ),
    (
        '30000000-0000-4000-8000-000000000010',
        '10000000-0000-4000-8000-000000000002',
        '20000000-0000-4000-8000-000000000005',
        'Review launch performance',
        'Evaluate launch results against the established success metrics.',
        'Low',
        'Backlog',
        '2027-01-21T09:00:00Z',
        '2027-01-31T17:00:00Z',
        2,
        seed_owner_id
    );


    -- ========================================================
    -- 4. Task Dependencies
    --
    -- task_id depends on depends_on_task_id.
    -- ========================================================

    INSERT INTO public.task_dependencies (
        id,
        task_id,
        depends_on_task_id
    )
    VALUES
    (
        '40000000-0000-4000-8000-000000000001',
        '30000000-0000-4000-8000-000000000003',
        '30000000-0000-4000-8000-000000000001'
    ),
    (
        '40000000-0000-4000-8000-000000000002',
        '30000000-0000-4000-8000-000000000004',
        '30000000-0000-4000-8000-000000000003'
    ),
    (
        '40000000-0000-4000-8000-000000000003',
        '30000000-0000-4000-8000-000000000005',
        '30000000-0000-4000-8000-000000000004'
    ),
    (
        '40000000-0000-4000-8000-000000000004',
        '30000000-0000-4000-8000-000000000008',
        '30000000-0000-4000-8000-000000000007'
    ),
    (
        '40000000-0000-4000-8000-000000000005',
        '30000000-0000-4000-8000-000000000009',
        '30000000-0000-4000-8000-000000000008'
    ),
    (
        '40000000-0000-4000-8000-000000000006',
        '30000000-0000-4000-8000-000000000010',
        '30000000-0000-4000-8000-000000000009'
    )
    ON CONFLICT (task_id, depends_on_task_id) DO NOTHING;

END $$;

COMMIT;
