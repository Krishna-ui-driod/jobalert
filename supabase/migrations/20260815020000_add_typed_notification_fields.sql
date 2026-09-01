-- Migration: Add typed notification fields (release_date, action_link, deadline_date, additional_details)
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS release_date date;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS action_link text;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS deadline_date date;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS additional_details text;

-- Backfill action_link and additional_details from existing link_url and description if present
UPDATE public.notifications
SET action_link = COALESCE(action_link, link_url),
    additional_details = COALESCE(additional_details, description)
WHERE action_link IS NULL OR additional_details IS NULL;
