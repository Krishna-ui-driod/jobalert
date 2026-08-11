-- Add is_all_india column to public.exams table
-- Marks whether an exam is a Central Govt / All India level recruitment
alter table public.exams add column if not exists is_all_india boolean NOT NULL DEFAULT false;
