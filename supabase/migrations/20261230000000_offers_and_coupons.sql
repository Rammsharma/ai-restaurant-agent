-- Offers managed from the owner dashboard, and the promo code used on a booking.

create table if not exists public.offers (
  id text primary key,
  data jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.offers enable row level security;
-- Server only (the site reads offers through its own API).
grant all on public.offers to service_role;

alter table public.bookings add column if not exists coupon jsonb;
-- Finding past uses of a code quickly (once per guest).
create index if not exists bookings_coupon_code_idx on public.bookings ((coupon ->> 'code')) where coupon is not null;
