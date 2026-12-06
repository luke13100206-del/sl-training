-- =====================================================================
-- SL TRAINING — esquema do banco, segurança (RLS) e armazenamento
-- Execute inteiro no Supabase: SQL Editor > New query > Run
-- =====================================================================
create extension if not exists "pgcrypto";

-- ---------- TABELAS ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin','student')),
  full_name text not null default '',
  username text unique,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.app_settings (
  id int primary key default 1 check (id = 1),
  app_name text not null default 'SL TRAINING',
  logo_url text,
  contact_phone text,
  contact_email text,
  contact_whatsapp text,
  contact_instagram text,
  contact_address text,
  updated_at timestamptz not null default now()
);
insert into public.app_settings (id) values (1) on conflict do nothing;

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete cascade,
  full_name text not null,
  photo_url text,
  age int check (age between 5 and 120),
  sex text check (sex in ('masculino','feminino','outro')),
  weight_kg numeric(5,2) check (weight_kg > 0),
  height_cm numeric(5,1) check (height_cm > 0),
  goal text check (goal in ('hipertrofia','emagrecimento','recomposicao','condicionamento')),
  start_date date,
  notes text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.exercise_library (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  muscle_group text not null default '',
  photo_url text,
  video_url text,
  sets int not null default 3 check (sets between 1 and 20),
  reps text not null default '12',
  suggested_load text,
  rest_seconds int not null default 60 check (rest_seconds between 0 and 900),
  technical_notes text,
  execution_type text not null default 'normal',
  created_at timestamptz not null default now()
);

create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  name text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists plans_student_idx on public.plans(student_id);

create table if not exists public.plan_days (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans(id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6), -- 0=segunda ... 6=domingo
  is_rest boolean not null default true,
  label text,   -- ex.: Treino A
  title text,   -- ex.: Peito e tríceps
  unique (plan_id, weekday)
);

create table if not exists public.plan_exercises (
  id uuid primary key default gen_random_uuid(),
  plan_day_id uuid not null references public.plan_days(id) on delete cascade,
  library_id uuid references public.exercise_library(id) on delete set null,
  position int not null default 0,
  name text not null,
  muscle_group text not null default '',
  photo_url text,
  video_url text,
  sets int not null default 3 check (sets between 1 and 20),
  reps text not null default '12',
  suggested_load text,
  rest_seconds int not null default 60 check (rest_seconds between 0 and 900),
  technical_notes text,
  execution_type text not null default 'normal'
);
create index if not exists plan_ex_day_idx on public.plan_exercises(plan_day_id);

create table if not exists public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  plan_day_id uuid references public.plan_days(id) on delete set null,
  day_label text,
  performed_on date not null default current_date,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  unique (student_id, plan_day_id, performed_on)
);
create index if not exists sessions_student_idx on public.workout_sessions(student_id, performed_on desc);

create table if not exists public.set_logs (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.workout_sessions(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  plan_exercise_id uuid references public.plan_exercises(id) on delete set null,
  exercise_name text not null,
  set_number int not null check (set_number > 0),
  load_kg numeric(6,2) not null check (load_kg >= 0 and load_kg <= 1000),
  reps int not null check (reps >= 0 and reps <= 1000),
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  edit_count int not null default 0,
  unique (session_id, plan_exercise_id, set_number)
);
create index if not exists logs_student_idx on public.set_logs(student_id, created_at desc);
create index if not exists logs_session_idx on public.set_logs(session_id);

create table if not exists public.set_log_audit (
  id uuid primary key default gen_random_uuid(),
  set_log_id uuid not null references public.set_logs(id) on delete cascade,
  student_id uuid not null,
  old_load_kg numeric(6,2),
  old_reps int,
  new_load_kg numeric(6,2),
  new_reps int,
  changed_by uuid,
  changed_at timestamptz not null default now()
);
create index if not exists audit_student_idx on public.set_log_audit(student_id);

-- ---------- FUNÇÕES AUXILIARES ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and active);
$$;

create or replace function public.my_student_id() returns uuid
language sql stable security definer set search_path = public as $$
  select s.id from public.students s
  join public.profiles p on p.id = s.user_id
  where s.user_id = auth.uid() and p.active and s.active
  limit 1;
$$;

-- ---------- TRIGGERS ----------
create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists trg_students_updated on public.students;
create trigger trg_students_updated before update on public.students
  for each row execute function public.set_updated_at();
drop trigger if exists trg_plans_updated on public.plans;
create trigger trg_plans_updated before update on public.plans
  for each row execute function public.set_updated_at();
drop trigger if exists trg_settings_updated on public.app_settings;
create trigger trg_settings_updated before update on public.app_settings
  for each row execute function public.set_updated_at();

-- Atualiza "updated_at" da ficha quando dias/exercícios mudam
create or replace function public.touch_plan_from_day() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.plans set updated_at = now() where id = coalesce(new.plan_id, old.plan_id);
  return null;
end $$;
drop trigger if exists trg_touch_plan_day on public.plan_days;
create trigger trg_touch_plan_day after insert or update or delete on public.plan_days
  for each row execute function public.touch_plan_from_day();

create or replace function public.touch_plan_from_exercise() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.plans set updated_at = now()
  where id = (select plan_id from public.plan_days where id = coalesce(new.plan_day_id, old.plan_day_id));
  return null;
end $$;
drop trigger if exists trg_touch_plan_ex on public.plan_exercises;
create trigger trg_touch_plan_ex after insert or update or delete on public.plan_exercises
  for each row execute function public.touch_plan_from_exercise();

-- Auditoria: qualquer alteração de carga/repetições fica registrada
create or replace function public.audit_set_log() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.load_kg is distinct from old.load_kg or new.reps is distinct from old.reps then
    insert into public.set_log_audit (set_log_id, student_id, old_load_kg, old_reps, new_load_kg, new_reps, changed_by)
    values (old.id, old.student_id, old.load_kg, old.reps, new.load_kg, new.reps, auth.uid());
    new.edit_count := old.edit_count + 1;
    new.edited_at := now();
  end if;
  return new;
end $$;
drop trigger if exists trg_audit_set_log on public.set_logs;
create trigger trg_audit_set_log before update on public.set_logs
  for each row execute function public.audit_set_log();

-- ---------- RLS ----------
alter table public.profiles         enable row level security;
alter table public.app_settings     enable row level security;
alter table public.students         enable row level security;
alter table public.exercise_library enable row level security;
alter table public.plans            enable row level security;
alter table public.plan_days        enable row level security;
alter table public.plan_exercises   enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.set_logs         enable row level security;
alter table public.set_log_audit    enable row level security;

-- profiles
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_admin_write on public.profiles;
create policy profiles_admin_write on public.profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- app_settings (leitura pública para exibir logo/nome na tela de login)
drop policy if exists settings_select on public.app_settings;
create policy settings_select on public.app_settings for select to anon, authenticated using (true);
drop policy if exists settings_admin_update on public.app_settings;
create policy settings_admin_update on public.app_settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- students
drop policy if exists students_select on public.students;
create policy students_select on public.students for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists students_admin_write on public.students;
create policy students_admin_write on public.students for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- exercise_library (somente admin)
drop policy if exists library_admin on public.exercise_library;
create policy library_admin on public.exercise_library for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- plans
drop policy if exists plans_admin on public.plans;
create policy plans_admin on public.plans for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists plans_student_select on public.plans;
create policy plans_student_select on public.plans for select to authenticated
  using (student_id = public.my_student_id());

-- plan_days
drop policy if exists days_admin on public.plan_days;
create policy days_admin on public.plan_days for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists days_student_select on public.plan_days;
create policy days_student_select on public.plan_days for select to authenticated
  using (plan_id in (select id from public.plans where student_id = public.my_student_id()));

-- plan_exercises
drop policy if exists pex_admin on public.plan_exercises;
create policy pex_admin on public.plan_exercises for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists pex_student_select on public.plan_exercises;
create policy pex_student_select on public.plan_exercises for select to authenticated
  using (plan_day_id in (
    select d.id from public.plan_days d
    join public.plans p on p.id = d.plan_id
    where p.student_id = public.my_student_id()));

-- workout_sessions
drop policy if exists sessions_admin_read on public.workout_sessions;
create policy sessions_admin_read on public.workout_sessions for select to authenticated
  using (public.is_admin());
drop policy if exists sessions_admin_delete on public.workout_sessions;
create policy sessions_admin_delete on public.workout_sessions for delete to authenticated
  using (public.is_admin());
drop policy if exists sessions_student_select on public.workout_sessions;
create policy sessions_student_select on public.workout_sessions for select to authenticated
  using (student_id = public.my_student_id());
drop policy if exists sessions_student_insert on public.workout_sessions;
create policy sessions_student_insert on public.workout_sessions for insert to authenticated
  with check (student_id = public.my_student_id());
drop policy if exists sessions_student_update on public.workout_sessions;
create policy sessions_student_update on public.workout_sessions for update to authenticated
  using (student_id = public.my_student_id()) with check (student_id = public.my_student_id());

-- set_logs (aluno NÃO pode excluir; alterações são auditadas pelo trigger)
drop policy if exists logs_admin_read on public.set_logs;
create policy logs_admin_read on public.set_logs for select to authenticated
  using (public.is_admin());
drop policy if exists logs_admin_delete on public.set_logs;
create policy logs_admin_delete on public.set_logs for delete to authenticated
  using (public.is_admin());
drop policy if exists logs_student_select on public.set_logs;
create policy logs_student_select on public.set_logs for select to authenticated
  using (student_id = public.my_student_id());
drop policy if exists logs_student_insert on public.set_logs;
create policy logs_student_insert on public.set_logs for insert to authenticated
  with check (
    student_id = public.my_student_id()
    and exists (select 1 from public.workout_sessions ws where ws.id = session_id and ws.student_id = public.my_student_id())
  );
drop policy if exists logs_student_update on public.set_logs;
create policy logs_student_update on public.set_logs for update to authenticated
  using (student_id = public.my_student_id())
  with check (
    student_id = public.my_student_id()
    and exists (select 1 from public.workout_sessions ws where ws.id = session_id and ws.student_id = public.my_student_id())
  );

-- set_log_audit (somente leitura; escrita apenas via trigger)
drop policy if exists audit_admin_read on public.set_log_audit;
create policy audit_admin_read on public.set_log_audit for select to authenticated
  using (public.is_admin());
drop policy if exists audit_student_read on public.set_log_audit;
create policy audit_student_read on public.set_log_audit for select to authenticated
  using (student_id = public.my_student_id());

-- ---------- STORAGE ----------
-- Bucket "media": logo/, students/, exercises/photos/, exercises/videos/
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', true, 52428800)
on conflict (id) do update set public = true, file_size_limit = 52428800;

drop policy if exists media_public_read on storage.objects;
create policy media_public_read on storage.objects for select
  using (bucket_id = 'media');
drop policy if exists media_admin_insert on storage.objects;
create policy media_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and public.is_admin());
drop policy if exists media_admin_update on storage.objects;
create policy media_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'media' and public.is_admin());
drop policy if exists media_admin_delete on storage.objects;
create policy media_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'media' and public.is_admin());
