-- Create contact_messages table for storing user contact inquiries & feedback
create table if not exists contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  subject text,
  message text not null,
  created_at timestamptz default now()
);

-- Enable Row Level Security
alter table contact_messages enable row level security;

-- Allow public (anon) users to insert contact messages
create policy "Allow public insert to contact_messages"
  on contact_messages for insert
  with check (true);

-- Allow admins/authenticated users to view contact messages
create policy "Allow authenticated read contact_messages"
  on contact_messages for select
  using (true);
