-- Customers (Supabase Auth + profiles) and the restaurant's data.
-- The app's server writes bookings with the service role key; customers read their
-- own rows through Row Level Security.

-- ---------- Profiles: one per auth user, same UUID forever ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 80),
  mobile_number text not null check (mobile_number ~ '^\+?[0-9]{10,15}$'),
  email text not null,
  age int not null check (age between 18 and 120),
  gender text not null check (gender in ('male', 'female', 'other', 'prefer_not_to_say')),
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- One account per email and per mobile number.
create unique index profiles_email_key on public.profiles (lower(email));
create unique index profiles_mobile_key on public.profiles (mobile_number);

-- Create the profile from the sign-up form's details when the auth user is created.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, mobile_number, email, age, gender)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'mobile_number',
    new.email,
    (new.raw_user_meta_data ->> 'age')::int,
    new.raw_user_meta_data ->> 'gender'
  );
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep the profile's email in step with the login email.
create function public.sync_profile_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = new.email, updated_at = now() where id = new.id;
  return new;
end;
$$;
create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function public.sync_profile_email();

-- Customers may edit their details, but never their id, email (follows auth) or role.
create function public.protect_profile_columns() returns trigger
language plpgsql set search_path = '' as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and current_user not in ('postgres', 'supabase_admin') then
    new.id := old.id;
    new.role := old.role;
    new.email := old.email;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger profiles_protect before update on public.profiles
  for each row execute function public.protect_profile_columns();

alter table public.profiles enable row level security;
create policy "Customers read their own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "Customers update their own profile" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- ---------- Bookings ----------
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  booking_reference text not null unique,
  -- Null for bookings made by guests without an account (e.g. through the chat).
  customer_id uuid references public.profiles (id) on delete set null,
  customer_name text not null,
  customer_email text,
  customer_phone text not null,
  booking_date date not null,
  booking_time time not null,
  number_of_guests int not null check (number_of_guests > 0),
  special_requests text,
  occasion text,
  -- pending = held while the token is paid; completed = the guest was seated.
  booking_status text not null check (booking_status in ('pending', 'confirmed', 'cancelled', 'completed', 'no_show')),
  table_id text,
  table_room text,
  preorder jsonb not null default '[]',
  paid_usd numeric(10, 2) not null default 0,
  food_deposit_usd numeric(10, 2) not null default 0,
  refund_due_usd numeric(10, 2) not null default 0,
  hold_until timestamptz,
  channel text not null default 'form',
  source text,
  session_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index bookings_date_idx on public.bookings (booking_date);
create index bookings_customer_idx on public.bookings (customer_id, booking_date);
-- A customer can't hold two active bookings for the exact same slot (the app also
-- blocks overlapping times; this is the database's last line of defence).
create unique index bookings_one_active_per_slot on public.bookings (customer_id, booking_date, booking_time)
  where customer_id is not null and booking_status in ('pending', 'confirmed');

alter table public.bookings enable row level security;
create policy "Customers read their own bookings" on public.bookings
  for select to authenticated using ((select auth.uid()) = customer_id);
create policy "Customers create bookings only for themselves" on public.bookings
  for insert to authenticated with check ((select auth.uid()) = customer_id and booking_status = 'pending');
-- No update/delete policies: changes and cancellations go through the app's server,
-- which checks ownership, tables and tokens.

-- ---------- Restaurant data the server keeps (no client access) ----------
create table public.payments (
  id text primary key,
  reservation_id uuid not null references public.bookings (id) on delete cascade,
  status text not null,
  data jsonb not null,
  created_at timestamptz not null default now()
);
create index payments_reservation_idx on public.payments (reservation_id, status);

create table public.handoffs (id text primary key, data jsonb not null, created_at timestamptz not null default now());
create table public.events (id text primary key, data jsonb not null, created_at timestamptz not null default now());
create index events_created_idx on public.events (created_at);
create table public.dining_tables (id text primary key, data jsonb not null);

alter table public.payments enable row level security;
alter table public.handoffs enable row level security;
alter table public.events enable row level security;
alter table public.dining_tables enable row level security;

-- ---------- API access ----------
-- Explicit grants, so this works even when the project doesn't expose new tables
-- automatically. RLS above still decides which rows each customer sees.
grant usage on schema public to anon, authenticated, service_role;
grant select, update on public.profiles to authenticated;
grant select, insert on public.bookings to authenticated;
grant all on public.profiles, public.bookings, public.payments, public.handoffs, public.events, public.dining_tables to service_role;
