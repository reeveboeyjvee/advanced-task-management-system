-- ============================================================
-- TaskHub - Storage and Scheduled Jobs
-- Migration: 005_storage_and_scheduled_jobs.sql
--
-- Purpose:
-- - Recreates the private avatar storage bucket
-- - Recreates the avatar storage access policies
-- - Enables pg_cron for scheduled notifications
-- - Schedules task deadline notifications every 15 minutes
-- ============================================================

BEGIN;

-- ============================================================
-- 1. Avatar Storage Bucket
-- ============================================================

INSERT INTO storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
)
VALUES (
    'avatars',
    'avatars',
    false,
    2097152,
    ARRAY[
        'image/jpeg',
        'image/png',
        'image/webp'
    ]
)
ON CONFLICT (id)
DO UPDATE SET
    name = EXCLUDED.name,
    public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;


-- ============================================================
-- 2. Avatar Storage Policies
-- ============================================================

-- Remove existing policies before recreating them.

DROP POLICY IF EXISTS
    "Authenticated users can view avatars"
ON storage.objects;

DROP POLICY IF EXISTS
    "Users can delete their own avatar"
ON storage.objects;

DROP POLICY IF EXISTS
    "Users can update their own avatar"
ON storage.objects;

DROP POLICY IF EXISTS
    "Users can upload their own avatar"
ON storage.objects;


-- Authenticated users can view files in the avatars bucket.

CREATE POLICY "Authenticated users can view avatars"
ON storage.objects
FOR SELECT
TO authenticated
USING (
    bucket_id = 'avatars'
);


-- Users can delete only their own avatar files.

CREATE POLICY "Users can delete their own avatar"
ON storage.objects
FOR DELETE
TO authenticated
USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] =
        (SELECT auth.uid())::text
);


-- Users can update only their own avatar files.

CREATE POLICY "Users can update their own avatar"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] =
        (SELECT auth.uid())::text
)
WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] =
        (SELECT auth.uid())::text
);


-- Users can upload files only into their own avatar folder.

CREATE POLICY "Users can upload their own avatar"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] =
        (SELECT auth.uid())::text
);


-- ============================================================
-- 3. Scheduled Task Deadline Notifications
-- ============================================================

-- pg_cron is already installed in the current database.
-- IF NOT EXISTS keeps this setup safe to reproduce.

CREATE EXTENSION IF NOT EXISTS pg_cron;


-- Remove the existing matching notification schedule before
-- recreating it, preventing duplicate scheduled jobs.

DO $$
DECLARE
    existing_job RECORD;
BEGIN
    FOR existing_job IN
        SELECT jobid
        FROM cron.job
        WHERE schedule = '*/15 * * * *'
          AND command =
              'SELECT public.process_task_deadline_notifications();'
    LOOP
        PERFORM cron.unschedule(existing_job.jobid);
    END LOOP;
END;
$$;


-- Run deadline notification processing every 15 minutes.

SELECT cron.schedule(
    'task-deadline-notifications',
    '*/15 * * * *',
    'SELECT public.process_task_deadline_notifications();'
);

COMMIT;
