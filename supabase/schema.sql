-- Şehir Hayatı RP: Supabase başlangıç şeması
-- Bu şema profil/oda/ilerleme verilerini saklar.
-- Oyuncu hareketinin otoritatif senkronizasyonu için ayrıca gerçek zamanlı oyun sunucusu gerekir.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Oyuncu',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  max_players integer not null default 10 check (max_players between 1 and 10),
  created_at timestamptz not null default now()
);

create table if not exists public.room_players (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  character_id text not null check (character_id in (
    'erdem','lutfi','battal','ali-varis','mustafa',
    'muammer','polat','orhan','selim','muhterem'
  )),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id),
  unique (room_id, character_id)
);

create table if not exists public.player_progress (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  money bigint not null default 2500 check (money >= 0),
  level integer not null default 1 check (level >= 1),
  experience bigint not null default 0 check (experience >= 0),
  selected_character text,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.room_players enable row level security;
alter table public.player_progress enable row level security;

create policy "profiles are readable by authenticated users"
on public.profiles for select to authenticated using (true);
create policy "users insert their own profile"
on public.profiles for insert to authenticated with check (auth.uid() = id);
create policy "users update their own profile"
on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

create policy "authenticated users can view rooms"
on public.rooms for select to authenticated using (true);
create policy "users create rooms as themselves"
on public.rooms for insert to authenticated with check (auth.uid() = owner_id);
create policy "room owners can update their rooms"
on public.rooms for update to authenticated using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "authenticated users can view room roster"
on public.room_players for select to authenticated using (true);
create policy "users can leave their own room slot"
on public.room_players for delete to authenticated using (auth.uid() = user_id);
create policy "users read their own progress"
on public.player_progress for select to authenticated using (auth.uid() = user_id);
-- İlerleme kayıtlarını istemci doğrudan değiştiremez; sonraki aşamada güvenilir oyun sunucusu yazar.

-- Tek işlem içinde kapasiteyi ve karakter benzersizliğini kontrol eder.
-- İstemci doğrudan room_players INSERT yapamaz; oda katılımı bu RPC üzerinden yapılır.
create or replace function public.join_room(p_room_id uuid, p_character_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_max integer;
  v_count integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select max_players into v_max
  from public.rooms
  where id = p_room_id
  for update;

  if v_max is null then
    raise exception 'Room not found';
  end if;

  select count(*) into v_count
  from public.room_players
  where room_id = p_room_id;

  if v_count >= v_max then
    raise exception 'Room is full';
  end if;

  insert into public.room_players(room_id, user_id, character_id)
  values (p_room_id, auth.uid(), p_character_id);
end;
$$;

revoke all on function public.join_room(uuid, text) from public;
grant execute on function public.join_room(uuid, text) to authenticated;

-- Oda listesi için Realtime yayınını açar. Bu, karakter konum senkronizasyonu değildir.
do $$
begin
  alter publication supabase_realtime add table public.room_players;
exception when duplicate_object then
  null;
end $$;

-- Yeni hesap açılınca oyuncu profili ve başlangıç bakiyesi oluşturulur.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles(id, display_name)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'Oyuncu')
  )
  on conflict (id) do nothing;

  insert into public.player_progress(user_id, money)
  values (new.id, 2500)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();