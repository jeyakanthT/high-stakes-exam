create type public.user_role as enum ('student', 'admin', 'coach', 'superadmin');

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique,
  full_name text not null,
  email text unique,
  phone text,
  language_code text not null default 'en',
  partner_center_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  exam text not null default 'NEET',
  subject text not null,
  chapter text not null,
  difficulty smallint not null check (difficulty between 1 and 5),
  language_code text not null default 'en',
  prompt text not null,
  options jsonb not null,
  correct_option text not null,
  explanation text,
  created_at timestamptz not null default now()
);

create table if not exists public.attempts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  selected_option text not null,
  is_correct boolean not null,
  time_ms integer,
  created_at timestamptz not null default now()
);

create table if not exists public.weak_areas (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  subject text not null,
  chapter text not null,
  wrong_count integer not null default 0,
  trend_7d numeric(5,2) not null default 0,
  updated_at timestamptz not null default now(),
  unique(student_id, chapter)
);

create table if not exists public.coach_sessions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  coach_auth_user_id uuid,
  starts_at timestamptz not null,
  status text not null default 'scheduled',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  razorpay_payment_id text unique,
  amount_paise integer not null,
  status text not null,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.user_roles (
  auth_user_id uuid primary key,
  role public.user_role not null,
  created_at timestamptz not null default now()
);

alter table public.students enable row level security;
alter table public.attempts enable row level security;
alter table public.weak_areas enable row level security;
alter table public.coach_sessions enable row level security;
alter table public.payments enable row level security;

create policy if not exists "student can read own profile"
on public.students
for select
using (auth.uid() = auth_user_id);

create policy if not exists "student can read own attempts"
on public.attempts
for select
using (
  exists (
    select 1 from public.students s
    where s.id = attempts.student_id and s.auth_user_id = auth.uid()
  )
);

create policy if not exists "partner admin full access to students"
on public.students
for all
using (
  exists (
    select 1 from public.user_roles ur
    where ur.auth_user_id = auth.uid() and ur.role = 'admin'
  )
)
with check (
  exists (
    select 1 from public.user_roles ur
    where ur.auth_user_id = auth.uid() and ur.role = 'admin'
  )
);
