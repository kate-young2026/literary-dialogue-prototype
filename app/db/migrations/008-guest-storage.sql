-- Review and apply only to the intended test project. No existing rows are changed.
begin;
create table public.ld_guest_sessions (
  id uuid primary key default gen_random_uuid(),
  token_digest text not null unique check (token_digest ~ '^[0-9a-f]{64}$'),
  assignment_version text not null check (length(assignment_version) between 1 and 100),
  character text not null check (character in ('지민','김은하','김초엽 작가 AI')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  submitted_session_id uuid unique references public.ld_sessions(id),
  submitted_at timestamptz,
  check ((submitted_session_id is null) = (submitted_at is null))
);
create table public.ld_guest_messages (
  id uuid primary key default gen_random_uuid(),
  guest_id uuid not null references public.ld_guest_sessions(id),
  turn_index integer not null check (turn_index between 1 and 100),
  role text not null check (role in ('student','assistant')),
  content text not null check (length(trim(content)) between 1 and 4000),
  created_at timestamptz not null default now(),
  unique (guest_id, turn_index, role)
);
create table public.ld_guest_summary_drafts (
  guest_id uuid not null references public.ld_guest_sessions(id),
  version integer not null check (version between 1 and 3),
  content text not null check (length(content) <= 10000),
  created_at timestamptz not null default now(),
  primary key (guest_id, version)
);
-- Operational events contain no cookie, code, student identity or message content.
create table public.ld_guest_events (
  id bigint generated always as identity primary key,
  guest_id uuid not null references public.ld_guest_sessions(id),
  event_type text not null check (event_type in ('created','message_saved','reply_saved','draft_saved','submitted')),
  created_at timestamptz not null default now()
);
alter table public.ld_guest_sessions enable row level security;
alter table public.ld_guest_messages enable row level security;
alter table public.ld_guest_summary_drafts enable row level security;
alter table public.ld_guest_events enable row level security;
revoke all on public.ld_guest_sessions, public.ld_guest_messages, public.ld_guest_summary_drafts, public.ld_guest_events from public, anon, authenticated;
grant select, insert, update on public.ld_guest_sessions to service_role;
grant select, insert on public.ld_guest_messages, public.ld_guest_summary_drafts, public.ld_guest_events to service_role;
grant usage, select on sequence public.ld_guest_events_id_seq to service_role;
commit;
