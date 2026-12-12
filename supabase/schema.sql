create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text,
  username text not null,
  phone text not null default '',
  cpf text,
  role text not null check (role in ('admin', 'user')),
  is_active boolean not null default true,
  is_employee boolean not null default false,
  is_operation boolean not null default false
);

alter table public.profiles add column if not exists display_name text;
alter table public.profiles alter column display_name drop not null;
alter table public.profiles add column if not exists nome text;
alter table public.profiles add column if not exists cpf text;
alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists is_active boolean not null default true;
alter table public.profiles add column if not exists is_employee boolean not null default false;
alter table public.profiles add column if not exists is_operation boolean not null default false;

update public.profiles p
set username = coalesce(
  nullif(lower(btrim(p.username)), ''),
  nullif(lower(btrim(u.raw_user_meta_data ->> 'username')), ''),
  'user_' || left(replace(p.id::text, '-', ''), 16)
)
from auth.users u
where p.id = u.id;
update public.profiles
set phone = regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g');
alter table public.profiles alter column username set not null;
alter table public.profiles alter column phone set default '';
alter table public.profiles alter column phone set not null;

alter table public.profiles drop constraint if exists profiles_cpf_format;
alter table public.profiles
  add constraint profiles_cpf_format check (cpf is null or cpf ~ '^[0-9]{11}$');
alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles
  add constraint profiles_username_format check (username ~ '^[a-z0-9_.-]{3,30}$');
alter table public.profiles drop constraint if exists profiles_phone_format;
alter table public.profiles
  add constraint profiles_phone_format check (phone = '' or phone ~ '^[0-9]{10,15}$');

create unique index if not exists profiles_cpf_unique
  on public.profiles (cpf) where cpf is not null;
create unique index if not exists profiles_username_lower_unique
  on public.profiles (lower(username)) where username is not null;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  profile_name text := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '');
  profile_cpf text := regexp_replace(coalesce(new.raw_user_meta_data ->> 'cpf', ''), '[^0-9]', '', 'g');
  profile_username text := lower(btrim(coalesce(new.raw_user_meta_data ->> 'username', '')));
  profile_phone text := regexp_replace(coalesce(new.raw_user_meta_data ->> 'phone', ''), '[^0-9]', '', 'g');
begin
  if profile_cpf !~ '^[0-9]{11}$' then
    raise exception 'CPF inválido.';
  end if;
  if profile_username !~ '^[a-z0-9_.-]{3,30}$' then
    raise exception 'Usuário inválido.';
  end if;
  if profile_phone !~ '^[0-9]{10,15}$' then
    raise exception 'Telefone inválido.';
  end if;

  insert into public.profiles (id, nome, username, phone, cpf, role)
  values (new.id, coalesce(profile_name, profile_username), profile_username, profile_phone, profile_cpf, 'user');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
revoke all on function public.handle_new_user() from public, anon, authenticated;

create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index if not exists employees_name_lower_unique
  on public.employees (lower(name));

create table if not exists public.machines (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index if not exists machines_name_lower_unique
  on public.machines (lower(name));

drop trigger if exists machines_sync_name on public.machines;
drop function if exists public.sync_machine_name();

alter table public.machines add column if not exists machine_number integer;
alter table public.machines add column if not exists games text[] not null default '{}';
alter table public.machines add column if not exists processor text not null default '';
alter table public.machines add column if not exists gpu text not null default '';
alter table public.machines add column if not exists ram text not null default '';
alter table public.machines add column if not exists storage text not null default '';
alter table public.machines add column if not exists motherboard text not null default '';
alter table public.machines add column if not exists operating_system text not null default '';
alter table public.machines add column if not exists classification text;
update public.machines
set classification = 'Gamer'
where classification is null or classification not in ('Pro', 'Gamer');
alter table public.machines alter column classification set default 'Gamer';
alter table public.machines alter column classification set not null;
alter table public.machines drop constraint if exists machines_classification_check;
alter table public.machines
  add constraint machines_classification_check check (classification in ('Pro', 'Gamer'));
update public.machines
set machine_number = (regexp_match(name, '([0-9]+)$'))[1]::integer
where machine_number is null
  and name ~ '[1-9][0-9]*$';

with duplicate_numbers as (
  select id, row_number() over (partition by machine_number order by created_at, id) as occurrence
  from public.machines
  where machine_number is not null
)
update public.machines machine
set machine_number = null
from duplicate_numbers duplicate
where machine.id = duplicate.id and duplicate.occurrence > 1;

do $$
declare
  machine_record record;
  next_number integer;
begin
  for machine_record in
    select id from public.machines where machine_number is null order by created_at, id
  loop
    select coalesce(max(machine_number), 0) + 1
      into next_number from public.machines;
    update public.machines set machine_number = next_number where id = machine_record.id;
  end loop;
end;
$$;

update public.machines
set name = 'legacy-' || id::text
where name is distinct from 'PC ' || machine_number::text;
update public.machines
set name = 'PC ' || machine_number::text
where name is distinct from 'PC ' || machine_number::text;

alter table public.machines alter column machine_number set not null;
alter table public.machines drop constraint if exists machines_machine_number_positive;
alter table public.machines
  add constraint machines_machine_number_positive check (machine_number > 0);
create unique index if not exists machines_machine_number_unique
  on public.machines (machine_number);

create table if not exists public.consoles (
  id uuid primary key default gen_random_uuid(),
  console_number integer not null check (console_number > 0),
  console_type text not null default 'PS5' check (console_type = 'PS5'),
  games text[] not null default '{}',
  notes text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index if not exists consoles_console_number_unique
  on public.consoles (console_number);

create table if not exists public.equipment_inventory (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'Outros',
  quantity integer not null default 1 check (quantity > 0),
  condition_status text not null default 'Bom'
    check (condition_status in ('Novo', 'Bom', 'Atenção', 'Danificado')),
  location text not null default '',
  notes text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.saq_modules (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.saq_articles (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.saq_modules (id) on delete cascade,
  title text not null,
  description text not null default '',
  error_type text not null default 'Outro',
  images text[] not null default '{}',
  links text[] not null default '{}',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.booking_machine_options (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index if not exists booking_machine_options_name_lower_unique
  on public.booking_machine_options (lower(name));

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('corujao', 'comum')),
  client text not null,
  phone text not null,
  booking_date date not null,
  machines text[] not null default '{}',
  total numeric(10, 2) not null default 0 check (total >= 0),
  paid numeric(10, 2) not null default 0 check (paid >= 0),
  notes text not null default '',
  responsible text not null,
  created_at timestamptz not null default now()
);
alter table public.appointments
  add column if not exists attachments text[] not null default '{}';

create table if not exists public.weekly_schedule (
  day smallint not null check (day between 0 and 6),
  shift smallint not null check (shift >= 0),
  shift_name text not null default 'Turno',
  start_time time not null default '09:00',
  end_time time not null default '17:00',
  employee_name text,
  primary key (day, shift)
);

alter table public.weekly_schedule add column if not exists week_start date;
do $$
begin
  if exists (
    select week_start, day
    from public.weekly_schedule
    where shift >= 3
    group by week_start, day
    having count(*) > 1
  ) then
    raise exception 'weekly_schedule has multiple Corujão candidates on a day; consolidate them before applying this migration';
  end if;
end;
$$;

update public.weekly_schedule set shift = 3 where shift > 3;
alter table public.weekly_schedule add column if not exists shift_name text not null default 'Turno';
alter table public.weekly_schedule add column if not exists start_time time not null default '09:00';
alter table public.weekly_schedule add column if not exists end_time time not null default '17:00';
alter table public.weekly_schedule alter column employee_name drop not null;
update public.weekly_schedule
set week_start = current_date - (extract(isodow from current_date)::integer - 1)
where week_start is null;
alter table public.weekly_schedule alter column week_start set not null;
alter table public.weekly_schedule drop constraint if exists weekly_schedule_pkey;
alter table public.weekly_schedule
  add constraint weekly_schedule_pkey primary key (week_start, day, shift);
alter table public.weekly_schedule drop constraint if exists weekly_schedule_shift_check;
alter table public.weekly_schedule drop constraint if exists weekly_schedule_shift_nonnegative;
alter table public.weekly_schedule
  add constraint weekly_schedule_shift_nonnegative check (shift between 0 and 3);
alter table public.weekly_schedule drop constraint if exists weekly_schedule_time_range_valid;
alter table public.weekly_schedule
  add constraint weekly_schedule_time_range_valid check (start_time <> end_time);

update public.weekly_schedule s
set shift_name = case s.shift
      when 0 then 'Abertura'
      when 1 then 'Intermédio'
      when 2 then 'Fechamento'
      else 'Corujão'
    end,
    start_time = case
      when s.day between 1 and 3 and s.shift = 0 then '11:00'::time
      when s.day between 1 and 3 and s.shift = 1 then '14:00'::time
      when s.day between 1 and 3 and s.shift = 2 then '17:30'::time
      when s.shift = 0 then '17:30'::time
      else '09:00'::time
    end,
    end_time = case
      when s.day between 1 and 3 and s.shift = 0 then '17:30'::time
      when s.day between 1 and 3 and s.shift = 1 then '20:00'::time
      when s.day between 1 and 3 and s.shift = 2 then '22:00'::time
      when s.shift = 0 then '22:00'::time
      else '17:00'::time
    end
where s.shift_name = 'Turno'
  and s.start_time = '09:00'::time
  and s.end_time = '17:00'::time;

update public.profiles p
set is_employee = true
where exists (
  select 1
  from public.employees e
  where lower(e.name) = lower(p.username)
    or lower(e.name) = lower(coalesce(p.nome, ''))
);

update public.appointments a
set responsible = p.username
from public.profiles p
where p.is_employee
  and a.responsible is distinct from p.username
  and (
    lower(a.responsible) = lower(p.username)
    or lower(a.responsible) = lower(coalesce(p.nome, ''))
  );

update public.weekly_schedule s
set employee_name = p.username
from public.profiles p
where p.is_employee
  and s.employee_name is distinct from p.username
  and (
    lower(s.employee_name) = lower(p.username)
    or lower(s.employee_name) = lower(coalesce(p.nome, ''))
  );

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin' and is_active
  );
$$;

create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and is_active
  );
$$;

grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_active_user() to authenticated;

create or replace function public.can_manage_appointments()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid())
      and is_active
      and (role = 'admin' or is_employee)
  );
$$;

grant execute on function public.can_manage_appointments() to authenticated;

create or replace function public.can_manage_computers()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid())
      and is_active
      and (role = 'admin' or is_operation or is_employee)
  );
$$;

grant execute on function public.can_manage_computers() to authenticated;

create or replace function public.list_employee_profiles()
returns table (id uuid, name text, active boolean)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.username, p.is_active
  from public.profiles p
  where p.is_employee
    and p.is_active
    and public.is_active_user()
  order by p.username;
$$;

revoke all on function public.list_employee_profiles() from public, anon;
grant execute on function public.list_employee_profiles() to authenticated;

create or replace function public.update_my_profile(p_username text, p_phone text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalized_username text := lower(btrim(coalesce(p_username, '')));
  normalized_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  previous_username text;
begin
  if auth.uid() is null then
    raise exception 'É necessário estar autenticado.';
  end if;
  if not public.is_active_user() then
    raise exception 'A conta está bloqueada.';
  end if;
  if normalized_username !~ '^[a-z0-9_.-]{3,30}$' then
    raise exception 'Username inválido.';
  end if;
  if normalized_phone !~ '^[0-9]{10,15}$' then
    raise exception 'Telefone inválido.';
  end if;

  select p.username into previous_username
  from public.profiles p
  where p.id = (select auth.uid());
  if not found then
    raise exception 'Perfil não encontrado.';
  end if;

  update public.profiles
  set username = normalized_username, phone = normalized_phone
  where id = (select auth.uid());

  if previous_username is distinct from normalized_username then
    update public.appointments
    set responsible = normalized_username
    where responsible = previous_username;
    update public.weekly_schedule
    set employee_name = normalized_username
    where employee_name = previous_username;
  end if;

  return jsonb_build_object('username', normalized_username, 'phone', normalized_phone);
end;
$$;

revoke all on function public.update_my_profile(text, text) from public, anon;
grant execute on function public.update_my_profile(text, text) to authenticated;

create or replace function public.sync_employee_name()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.name is distinct from new.name then
    update public.appointments set responsible = new.name where responsible = old.name;
    update public.weekly_schedule set employee_name = new.name where employee_name = old.name;
  end if;
  return new;
end;
$$;

drop trigger if exists employees_sync_name on public.employees;
create trigger employees_sync_name
after update of name on public.employees
for each row execute function public.sync_employee_name();

alter table public.profiles enable row level security;
alter table public.employees enable row level security;
alter table public.machines enable row level security;
alter table public.consoles enable row level security;
alter table public.equipment_inventory enable row level security;
alter table public.saq_modules enable row level security;
alter table public.saq_articles enable row level security;
alter table public.booking_machine_options enable row level security;
alter table public.appointments enable row level security;
alter table public.weekly_schedule enable row level security;

grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.employees, public.machines to authenticated;
grant select, insert, update, delete on public.consoles, public.equipment_inventory to authenticated;
grant select, insert, update, delete on public.saq_modules, public.saq_articles to authenticated;
grant select, insert, update, delete on public.booking_machine_options to authenticated;
grant select, insert, update, delete on public.appointments, public.weekly_schedule to authenticated;

insert into storage.buckets (id, name, public, allowed_mime_types)
values (
  'appointment-attachments',
  'appointment-attachments',
  false,
  array['image/jpeg', 'image/png', 'application/pdf']
)
on conflict (id) do update
set public = false,
    allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, allowed_mime_types, file_size_limit)
values (
  'saq-article-images',
  'saq-article-images',
  false,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  8388608
)
on conflict (id) do update
set public = false,
    allowed_mime_types = excluded.allowed_mime_types,
    file_size_limit = excluded.file_size_limit;

drop policy if exists "Active users read reservation attachments" on storage.objects;
create policy "Active users read reservation attachments"
  on storage.objects for select to authenticated
  using (bucket_id = 'appointment-attachments' and public.is_active_user());
drop policy if exists "Admins upload reservation attachments" on storage.objects;
drop policy if exists "Admins and employees upload reservation attachments" on storage.objects;
create policy "Admins and employees upload reservation attachments"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'appointment-attachments'
    and public.can_manage_appointments()
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
drop policy if exists "Admins delete reservation attachments" on storage.objects;
drop policy if exists "Admins and employees delete reservation attachments" on storage.objects;
create policy "Admins and employees delete reservation attachments"
  on storage.objects for delete to authenticated
  using (bucket_id = 'appointment-attachments' and public.can_manage_appointments());

drop policy if exists "Active users read SAQ article images" on storage.objects;
create policy "Active users read SAQ article images"
  on storage.objects for select to authenticated
  using (bucket_id = 'saq-article-images' and public.is_active_user());
drop policy if exists "Admins upload SAQ article images" on storage.objects;
create policy "Admins upload SAQ article images"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'saq-article-images'
    and public.is_admin()
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
drop policy if exists "Admins delete SAQ article images" on storage.objects;
create policy "Admins delete SAQ article images"
  on storage.objects for delete to authenticated
  using (bucket_id = 'saq-article-images' and public.is_admin());

drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));
drop policy if exists "Admins read all profiles" on public.profiles;
create policy "Admins read all profiles"
  on public.profiles for select to authenticated
  using (public.is_admin());
drop policy if exists "Admins update profiles" on public.profiles;
create policy "Admins update profiles"
  on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Authenticated users read employees" on public.employees;
create policy "Authenticated users read employees"
  on public.employees for select to authenticated using (public.is_active_user());
drop policy if exists "Admins manage employees" on public.employees;
create policy "Admins manage employees"
  on public.employees for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Authenticated users read machines" on public.machines;
create policy "Authenticated users read machines"
  on public.machines for select to authenticated using (public.is_active_user());
drop policy if exists "Admins manage machines" on public.machines;
drop policy if exists "Admins and operation manage machines" on public.machines;
create policy "Admins and operation manage machines"
  on public.machines for all to authenticated
  using (public.can_manage_computers()) with check (public.can_manage_computers());

drop policy if exists "Active users read consoles" on public.consoles;
create policy "Active users read consoles"
  on public.consoles for select to authenticated using (public.is_active_user());
drop policy if exists "Authorized staff manage consoles" on public.consoles;
create policy "Authorized staff manage consoles"
  on public.consoles for all to authenticated
  using (public.can_manage_computers()) with check (public.can_manage_computers());

drop policy if exists "Active users read equipment inventory" on public.equipment_inventory;
create policy "Active users read equipment inventory"
  on public.equipment_inventory for select to authenticated using (public.is_active_user());
drop policy if exists "Authorized staff manage equipment inventory" on public.equipment_inventory;
create policy "Authorized staff manage equipment inventory"
  on public.equipment_inventory for all to authenticated
  using (public.can_manage_computers()) with check (public.can_manage_computers());

drop policy if exists "Active users read SAQ modules" on public.saq_modules;
create policy "Active users read SAQ modules"
  on public.saq_modules for select to authenticated using (public.is_active_user());
drop policy if exists "Admins manage SAQ modules" on public.saq_modules;
create policy "Admins manage SAQ modules"
  on public.saq_modules for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Active users read SAQ articles" on public.saq_articles;
create policy "Active users read SAQ articles"
  on public.saq_articles for select to authenticated using (public.is_active_user());
drop policy if exists "Admins manage SAQ articles" on public.saq_articles;
create policy "Admins manage SAQ articles"
  on public.saq_articles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Authenticated users read booking machine options" on public.booking_machine_options;
create policy "Authenticated users read booking machine options"
  on public.booking_machine_options for select to authenticated
  using (public.is_active_user());
drop policy if exists "Admins manage booking machine options" on public.booking_machine_options;
create policy "Admins manage booking machine options"
  on public.booking_machine_options for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Authenticated users read appointments" on public.appointments;
create policy "Authenticated users read appointments"
  on public.appointments for select to authenticated using (public.is_active_user());
drop policy if exists "Admins insert appointments" on public.appointments;
drop policy if exists "Admins and employees insert appointments" on public.appointments;
create policy "Admins and employees insert appointments"
  on public.appointments for insert to authenticated with check (public.can_manage_appointments());
drop policy if exists "Admins update appointments" on public.appointments;
drop policy if exists "Admins and employees update appointments" on public.appointments;
create policy "Admins and employees update appointments"
  on public.appointments for update to authenticated
  using (public.can_manage_appointments()) with check (public.can_manage_appointments());
drop policy if exists "Admins delete appointments" on public.appointments;
drop policy if exists "Admins and employees delete appointments" on public.appointments;
create policy "Admins and employees delete appointments"
  on public.appointments for delete to authenticated using (public.can_manage_appointments());

drop policy if exists "Authenticated users read schedule" on public.weekly_schedule;
create policy "Authenticated users read schedule"
  on public.weekly_schedule for select to authenticated using (public.is_active_user());
drop policy if exists "Admins manage schedule" on public.weekly_schedule;
create policy "Admins manage schedule"
  on public.weekly_schedule for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

insert into public.employees (name)
select seed.name
from (values
  ('Funcionário 1'), ('Funcionário 2'), ('Funcionário 3'),
  ('Funcionário 4'), ('Funcionário 5'), ('Funcionário 6')
) as seed(name)
where not exists (
  select 1 from public.employees existing where lower(existing.name) = lower(seed.name)
);

insert into public.machines (name, machine_number)
select seed.name, seed.machine_number
from (values ('PC 1', 1), ('PC 2', 2), ('PC 3', 3)) as seed(name, machine_number)
where not exists (
  select 1 from public.machines existing
  where existing.machine_number = seed.machine_number
);

insert into public.booking_machine_options (name)
select seed.name
from (values ('PC PRO'), ('PS5'), ('PC')) as seed(name)
where not exists (
  select 1
  from public.booking_machine_options existing
  where lower(existing.name) = lower(seed.name)
);
