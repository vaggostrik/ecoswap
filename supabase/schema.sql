-- EcoSwap Database Schema
-- Run this in your Supabase SQL Editor

-- ─── Extensions ──────────────────────────────────────────────────────────────
create extension if not exists "uuid-ossp";

-- ─── Neighborhoods ───────────────────────────────────────────────────────────
create table neighborhoods (
  id          uuid primary key default uuid_generate_v4(),
  name        text not null,
  city        text not null default 'Αθήνα',
  description text,
  created_at  timestamptz not null default now()
);

-- Seed some neighborhoods
insert into neighborhoods (name, city, description) values
  ('Κυψέλη', 'Αθήνα', 'Η πράσινη καρδιά της Αθήνας'),
  ('Εξάρχεια', 'Αθήνα', 'Αλληλεγγύη και ανακύκλωση'),
  ('Κολωνάκι', 'Αθήνα', 'Ανταλλαγή με στυλ'),
  ('Πειραιάς', 'Πειραιάς', 'Παράκτια κοινότητα'),
  ('Θεσσαλονίκη Κέντρο', 'Θεσσαλονίκη', 'Η πρωτεύουσα του βορρά'),
  ('Τούμπα', 'Θεσσαλονίκη', 'Αλληλεγγύη της Τούμπας');

-- ─── Profiles ────────────────────────────────────────────────────────────────
create table profiles (
  id              uuid primary key references auth.users on delete cascade,
  username        text unique not null,
  full_name       text,
  avatar_url      text,
  bio             text,
  points_balance  integer not null default 50,  -- Bonus 50 points on signup
  neighborhood_id uuid references neighborhoods(id),
  last_decay_at   timestamptz not null default now(),
  created_at      timestamptz not null default now()
);

-- Auto-create profile on user signup
create or replace function handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into profiles (id, username, full_name)
  values (
    new.id,
    split_part(new.email, '@', 1) || '_' || substr(new.id::text, 1, 4),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure handle_new_user();

-- ─── Listings ────────────────────────────────────────────────────────────────
create type listing_category as enum ('item', 'skill');

create table listings (
  id           uuid primary key default uuid_generate_v4(),
  user_id      uuid not null references profiles(id) on delete cascade,
  title        text not null,
  description  text,
  category     listing_category not null default 'item',
  points_cost  integer not null check (points_cost > 0),
  image_url    text,
  is_available boolean not null default true,
  created_at   timestamptz not null default now()
);

-- ─── Exchanges ───────────────────────────────────────────────────────────────
create type exchange_status as enum ('pending', 'accepted', 'completed', 'cancelled');

create table exchanges (
  id            uuid primary key default uuid_generate_v4(),
  listing_id    uuid not null references listings(id),
  buyer_id      uuid not null references profiles(id),
  seller_id     uuid not null references profiles(id),
  points_amount integer not null,
  status        exchange_status not null default 'pending',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- ─── Messages ────────────────────────────────────────────────────────────────
create table messages (
  id          uuid primary key default uuid_generate_v4(),
  exchange_id uuid not null references exchanges(id) on delete cascade,
  sender_id   uuid not null references profiles(id),
  content     text not null,
  created_at  timestamptz not null default now()
);

-- ─── Point Transactions ──────────────────────────────────────────────────────
create type transaction_type as enum (
  'walk', 'cycling', 'recycle', 'plant', 'cleanup',
  'exchange_sell', 'exchange_buy', 'decay', 'signup_bonus'
);

create table point_transactions (
  id          uuid primary key default uuid_generate_v4(),
  user_id     uuid not null references profiles(id) on delete cascade,
  amount      integer not null,  -- positive = earned, negative = spent/decayed
  type        transaction_type not null,
  description text,
  created_at  timestamptz not null default now()
);

-- ─── Green Actions (for logging eco behavior) ────────────────────────────────
create type action_type as enum ('walk', 'cycling', 'recycle', 'plant', 'cleanup');

create table green_actions (
  id            uuid primary key default uuid_generate_v4(),
  user_id       uuid not null references profiles(id) on delete cascade,
  action        action_type not null,
  value         numeric not null default 1,  -- km for walk/cycling, count for recycle/plant
  points_earned integer not null,
  created_at    timestamptz not null default now()
);

-- ─── Leaderboard View ────────────────────────────────────────────────────────
create or replace view neighborhood_leaderboard as
select
  n.id,
  n.name,
  n.city,
  count(p.id)          as member_count,
  coalesce(sum(p.points_balance), 0) as total_points
from neighborhoods n
left join profiles p on p.neighborhood_id = n.id
group by n.id, n.name, n.city
order by total_points desc;

-- ─── Function: Log Green Action & Award Points ───────────────────────────────
create or replace function log_green_action(
  p_user_id     uuid,
  p_action      action_type,
  p_value       numeric
) returns integer language plpgsql security definer as $$
declare
  v_points integer;
  v_desc   text;
begin
  -- Points per unit
  case p_action
    when 'walk'    then v_points := floor(p_value * 5)::integer;   -- 5 pts/km
                        v_desc   := 'Περπάτημα ' || p_value || ' km';
    when 'cycling' then v_points := floor(p_value * 8)::integer;   -- 8 pts/km
                        v_desc   := 'Ποδήλατο ' || p_value || ' km';
    when 'recycle' then v_points := floor(p_value * 2)::integer;   -- 2 pts/item
                        v_desc   := 'Ανακύκλωση ' || p_value || ' αντικειμένων';
    when 'plant'   then v_points := floor(p_value * 100)::integer; -- 100 pts/tree
                        v_desc   := 'Φύτεψε ' || p_value || ' δέντρα';
    when 'cleanup' then v_points := floor(p_value * 20)::integer;  -- 20 pts/cleanup
                        v_desc   := 'Καθαρισμός ' || p_value || ' ώρες';
  end case;

  if v_points < 1 then v_points := 1; end if;

  insert into green_actions (user_id, action, value, points_earned)
  values (p_user_id, p_action, p_value, v_points);

  update profiles set points_balance = points_balance + v_points
  where id = p_user_id;

  insert into point_transactions (user_id, amount, type, description)
  values (p_user_id, v_points, p_action, v_desc);

  return v_points;
end;
$$;

-- ─── Function: Request Exchange ──────────────────────────────────────────────
create or replace function request_exchange(
  p_listing_id uuid,
  p_buyer_id   uuid
) returns uuid language plpgsql security definer as $$
declare
  v_listing   listings%rowtype;
  v_exchange_id uuid;
begin
  select * into v_listing from listings where id = p_listing_id and is_available = true;
  if not found then
    raise exception 'Η καταχώρηση δεν είναι διαθέσιμη';
  end if;

  if v_listing.user_id = p_buyer_id then
    raise exception 'Δεν μπορείς να ζητήσεις τη δική σου καταχώρηση';
  end if;

  -- Check buyer has enough points
  if (select points_balance from profiles where id = p_buyer_id) < v_listing.points_cost then
    raise exception 'Δεν έχεις αρκετούς πόντους';
  end if;

  -- Create exchange
  insert into exchanges (listing_id, buyer_id, seller_id, points_amount)
  values (p_listing_id, p_buyer_id, v_listing.user_id, v_listing.points_cost)
  returning id into v_exchange_id;

  -- Mark listing unavailable
  update listings set is_available = false where id = p_listing_id;

  return v_exchange_id;
end;
$$;

-- ─── Function: Complete Exchange ─────────────────────────────────────────────
create or replace function complete_exchange(
  p_exchange_id uuid,
  p_user_id     uuid
) returns void language plpgsql security definer as $$
declare
  v_exchange exchanges%rowtype;
begin
  select * into v_exchange from exchanges where id = p_exchange_id;
  if not found then raise exception 'Ανταλλαγή δεν βρέθηκε'; end if;
  if v_exchange.seller_id != p_user_id then
    raise exception 'Μόνο ο πωλητής μπορεί να ολοκληρώσει την ανταλλαγή';
  end if;
  if v_exchange.status != 'accepted' then
    raise exception 'Η ανταλλαγή πρέπει να είναι αποδεκτή πρώτα';
  end if;

  -- Transfer points
  update profiles set points_balance = points_balance - v_exchange.points_amount
  where id = v_exchange.buyer_id;

  update profiles set points_balance = points_balance + v_exchange.points_amount
  where id = v_exchange.seller_id;

  update exchanges set status = 'completed', updated_at = now()
  where id = p_exchange_id;

  insert into point_transactions (user_id, amount, type, description)
  values
    (v_exchange.buyer_id,  -v_exchange.points_amount, 'exchange_buy',  'Αγορά μέσω ανταλλαγής'),
    (v_exchange.seller_id,  v_exchange.points_amount, 'exchange_sell', 'Πώληση μέσω ανταλλαγής');
end;
$$;

-- ─── Function: Apply Point Decay ─────────────────────────────────────────────
create or replace function apply_point_decay(p_user_id uuid)
returns integer language plpgsql security definer as $$
declare
  v_profile    profiles%rowtype;
  v_months_elapsed integer;
  v_decay_amount   integer;
  v_new_balance    integer;
begin
  select * into v_profile from profiles where id = p_user_id;

  v_months_elapsed := floor(extract(epoch from (now() - v_profile.last_decay_at)) / (60*60*24*60))::integer;

  if v_months_elapsed < 1 then return v_profile.points_balance; end if;

  -- 30% decay per 2-month period, minimum 10 points
  v_decay_amount := least(
    floor(v_profile.points_balance * 0.30 * v_months_elapsed)::integer,
    v_profile.points_balance - 10
  );

  if v_decay_amount <= 0 then
    update profiles set last_decay_at = now() where id = p_user_id;
    return v_profile.points_balance;
  end if;

  v_new_balance := v_profile.points_balance - v_decay_amount;

  update profiles
  set points_balance = v_new_balance, last_decay_at = now()
  where id = p_user_id;

  insert into point_transactions (user_id, amount, type, description)
  values (p_user_id, -v_decay_amount, 'decay', 'Αποσβέση αδρανών πόντων (' || v_months_elapsed || ' περίοδοι)');

  return v_new_balance;
end;
$$;

-- ─── Row Level Security ──────────────────────────────────────────────────────
alter table profiles            enable row level security;
alter table listings            enable row level security;
alter table exchanges           enable row level security;
alter table messages            enable row level security;
alter table point_transactions  enable row level security;
alter table green_actions       enable row level security;
alter table neighborhoods       enable row level security;

-- Profiles
create policy "Public profiles are viewable by everyone"
  on profiles for select using (true);
create policy "Users can update own profile"
  on profiles for update using (auth.uid() = id);

-- Neighborhoods (read-only for users)
create policy "Neighborhoods are viewable by everyone"
  on neighborhoods for select using (true);

-- Listings
create policy "Listings are viewable by everyone"
  on listings for select using (true);
create policy "Users can insert own listings"
  on listings for insert with check (auth.uid() = user_id);
create policy "Users can update own listings"
  on listings for update using (auth.uid() = user_id);
create policy "Users can delete own listings"
  on listings for delete using (auth.uid() = user_id);

-- Exchanges
create policy "Users can view their own exchanges"
  on exchanges for select using (auth.uid() = buyer_id or auth.uid() = seller_id);
create policy "Users can insert exchanges as buyer"
  on exchanges for insert with check (auth.uid() = buyer_id);

-- Messages
create policy "Exchange participants can view messages"
  on messages for select using (
    exists (
      select 1 from exchanges e
      where e.id = exchange_id and (e.buyer_id = auth.uid() or e.seller_id = auth.uid())
    )
  );
create policy "Exchange participants can insert messages"
  on messages for insert with check (
    auth.uid() = sender_id and
    exists (
      select 1 from exchanges e
      where e.id = exchange_id and (e.buyer_id = auth.uid() or e.seller_id = auth.uid())
    )
  );

-- Point transactions
create policy "Users can view own transactions"
  on point_transactions for select using (auth.uid() = user_id);

-- Green actions
create policy "Users can view own green actions"
  on green_actions for select using (auth.uid() = user_id);

-- Enable realtime for messages
alter publication supabase_realtime add table messages;
alter publication supabase_realtime add table exchanges;
