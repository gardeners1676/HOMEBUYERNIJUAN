-- HomeBuyer ni Juan Phase 1 schema
-- Run in Supabase: SQL Editor > New query > paste > Run (or `supabase db push`).

create extension if not exists pgcrypto;

-- ───────────── agents ─────────────
create table public.agents (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid unique references auth.users(id) on delete set null,
  slug        text unique not null check (slug ~ '^[a-z0-9-]{2,40}$'),
  full_name   text not null,
  title       text,
  phone       text,          -- display format, e.g. 0968-853-1346
  sms_number  text,          -- 63XXXXXXXXXX, where lead alerts are sent
  email       text,
  office      text,
  bio         text,
  plan        text not null default 'pro' check (plan in ('starter','pro','team')),
  created_at  timestamptz not null default now()
);

-- ───────────── listings ─────────────
create table public.listings (
  id           uuid primary key default gen_random_uuid(),
  agent_id     uuid not null references public.agents(id) on delete cascade,
  project      text not null,
  developer    text,
  location     text,
  headline     text,
  description  text,
  price_min    numeric,
  price_max    numeric,
  area_min     numeric,
  area_max     numeric,
  unit_types   jsonb not null default '[]',   -- [{name, desc, beds}]
  amenities    jsonb not null default '[]',   -- [{key, name, desc}]
  calc_config  jsonb not null default '{}',   -- {vat, misc, bank, income, rates:{years:rate}, res:[], pct:[], term:[]}
  tour_url     text,
  map_query    text,
  disclaimer   text,
  is_published boolean not null default true,
  sort         int not null default 0,
  created_at   timestamptz not null default now()
);
create index on public.listings(agent_id);

-- ───────────── leads ─────────────
create table public.leads (
  id               uuid primary key default gen_random_uuid(),
  agent_id         uuid not null references public.agents(id) on delete cascade,
  listing_id       uuid references public.listings(id) on delete set null,
  name             text not null,
  phone            text,     -- 63XXXXXXXXXX
  email            text,
  source           text not null default 'website'
                   check (source in ('website','messenger','facebook','tiktok','viber','sms','walk-in','referral','other')),
  tag              text not null default 'Hot'
                   check (tag in ('Hot','Warm','Cold','Tripping','Reserved','Sold')),
  sms_opt_in       boolean not null default false,
  notes            text,
  last_contact_at  timestamptz not null default now(),
  created_at       timestamptz not null default now(),
  unique (agent_id, phone)
);
create index on public.leads(agent_id, tag);
create index on public.leads(agent_id, last_contact_at);

-- ───────────── messages (conversation history) ─────────────
create table public.messages (
  id         uuid primary key default gen_random_uuid(),
  lead_id    uuid not null references public.leads(id) on delete cascade,
  agent_id   uuid not null references public.agents(id) on delete cascade,
  direction  text not null check (direction in ('in','out','auto','note')),
  channel    text not null default 'website',
  body       text not null,
  created_at timestamptz not null default now()
);
create index on public.messages(lead_id, created_at);

-- ───────────── bookings (trippings) ─────────────
create table public.bookings (
  id              uuid primary key default gen_random_uuid(),
  agent_id        uuid not null references public.agents(id) on delete cascade,
  lead_id         uuid not null references public.leads(id) on delete cascade,
  listing_id      uuid references public.listings(id) on delete set null,
  unit_type       text,
  preferred_date  date,
  preferred_time  text,
  message         text,
  status          text not null default 'pending' check (status in ('pending','confirmed','done','no-show','cancelled')),
  created_at      timestamptz not null default now()
);
create index on public.bookings(agent_id, preferred_date);

-- ───────────── follow-up sequence (per agent) ─────────────
create table public.followup_steps (
  id          uuid primary key default gen_random_uuid(),
  agent_id    uuid not null references public.agents(id) on delete cascade,
  day_offset  int not null check (day_offset between 0 and 60),
  body        text not null,   -- placeholders: {name} {agent} {project} {phone}
  active      boolean not null default true,
  unique (agent_id, day_offset)
);

create table public.followup_jobs (
  id        uuid primary key default gen_random_uuid(),
  agent_id  uuid not null references public.agents(id) on delete cascade,
  lead_id   uuid not null references public.leads(id) on delete cascade,
  step_id   uuid references public.followup_steps(id) on delete set null,
  due_at    timestamptz not null,
  status    text not null default 'queued' check (status in ('queued','sent','skipped','failed')),
  sent_at   timestamptz,
  error     text,
  unique (lead_id, step_id)
);
create index on public.followup_jobs(status, due_at);

-- ───────────── link auth user to agent row by email ─────────────
create or replace function public.link_agent_to_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.agents set user_id = new.id
  where lower(email) = lower(new.email) and user_id is null;
  return new;
end $$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.link_agent_to_user();

-- helper: the agent id of the signed-in user
create or replace function public.my_agent_id()
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.agents where user_id = auth.uid()
$$;

-- ───────────── Row Level Security ─────────────
-- The public mini-site and booking API use the secret key on the server,
-- so anonymous visitors get no direct table access.
alter table public.agents          enable row level security;
alter table public.listings        enable row level security;
alter table public.leads           enable row level security;
alter table public.messages        enable row level security;
alter table public.bookings        enable row level security;
alter table public.followup_steps  enable row level security;
alter table public.followup_jobs   enable row level security;

create policy "own agent read"   on public.agents for select using (user_id = auth.uid());
create policy "own agent update" on public.agents for update using (user_id = auth.uid());

create policy "own listings" on public.listings       for all using (agent_id = public.my_agent_id()) with check (agent_id = public.my_agent_id());
create policy "own leads"    on public.leads          for all using (agent_id = public.my_agent_id()) with check (agent_id = public.my_agent_id());
create policy "own messages" on public.messages       for all using (agent_id = public.my_agent_id()) with check (agent_id = public.my_agent_id());
create policy "own bookings" on public.bookings       for all using (agent_id = public.my_agent_id()) with check (agent_id = public.my_agent_id());
create policy "own steps"    on public.followup_steps for all using (agent_id = public.my_agent_id()) with check (agent_id = public.my_agent_id());
create policy "own jobs"     on public.followup_jobs  for select using (agent_id = public.my_agent_id());
