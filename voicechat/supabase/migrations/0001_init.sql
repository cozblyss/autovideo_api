-- VoiceChat schema: run once in the Supabase SQL editor (or `supabase db push`).
-- Everything is protected by Row Level Security: a user can only ever see their
-- own data, their friends' profiles, and messages they sent or received.

create extension if not exists citext;

-- ─────────────────────────────────────────────────────────────── profiles ──
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  username     citext not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text   not null check (char_length(display_name) between 1 and 40),
  color        text   not null default '#FF9F43',
  avatar_url   text,
  created_at   timestamptz not null default now()
);

-- ──────────────────────────────────────────────────────────── friendships ──
create table public.friendships (
  id           uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status       text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at   timestamptz not null default now(),
  check (requester_id <> addressee_id)
);
-- one row per pair, whichever direction it was requested in
create unique index friendships_pair on public.friendships
  (least(requester_id, addressee_id), greatest(requester_id, addressee_id));

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);

create table public.mutes (
  user_id       uuid not null references public.profiles (id) on delete cascade,
  muted_user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (user_id, muted_user_id)
);

-- ─────────────────────────────────────────────────────────────── messages ──
create table public.messages (
  id                    uuid primary key default gen_random_uuid(),
  sender_id             uuid not null references public.profiles (id) on delete cascade,
  recipient_id          uuid not null references public.profiles (id) on delete cascade,
  audio_path            text not null,
  mime_type             text not null,
  duration              real not null check (duration > 0 and duration <= 31),
  waveform              real[] not null default '{}',
  self_destruct_seconds int  check (self_destruct_seconds in (3, 5, 10, 30)),
  unlock_at             timestamptz,          -- gift-wrapped: locked until this time
  heard_at              timestamptz,          -- first time the recipient played it
  destroy_at            timestamptz,          -- self-destruct: gone after this time
  transcription         text,
  created_at            timestamptz not null default now()
);
create index messages_pair_idx on public.messages (sender_id, recipient_id, created_at);
create index messages_recipient_idx on public.messages (recipient_id, created_at);

create table public.reactions (
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  emoji      text not null check (char_length(emoji) <= 8),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

-- per-user trash: hiding a message only hides it for you
create table public.hidden_messages (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  message_id uuid not null references public.messages (id) on delete cascade,
  hidden_at  timestamptz not null default now(),
  purged     boolean not null default false,   -- "Empty Trash" = purged
  primary key (user_id, message_id)
);

-- doorbell pings
create table public.pings (
  id           uuid primary key default gen_random_uuid(),
  sender_id    uuid not null references public.profiles (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  urgent       boolean not null default false,
  created_at   timestamptz not null default now()
);
create index pings_pair_idx on public.pings (sender_id, recipient_id, created_at desc);

create table public.push_tokens (
  token      text primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  platform   text not null check (platform in ('ios', 'android')),
  updated_at timestamptz not null default now()
);

-- user-generated content reports (required by App Store guideline 1.2)
create table public.reports (
  id               uuid primary key default gen_random_uuid(),
  reporter_id      uuid not null references public.profiles (id) on delete cascade,
  reported_user_id uuid not null references public.profiles (id) on delete cascade,
  message_id       uuid references public.messages (id) on delete set null,
  reason           text not null check (char_length(reason) <= 500),
  created_at       timestamptz not null default now()
);

-- ─────────────────────────────────────────────────────────────── helpers ──
-- security definer so they can be used inside policies without RLS recursion
create or replace function public.are_friends(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from friendships f
    where f.status = 'accepted'
      and least(f.requester_id, f.addressee_id) = least(a, b)
      and greatest(f.requester_id, f.addressee_id) = greatest(a, b)
  ) and not exists (
    select 1 from blocks bl
    where (bl.blocker_id = a and bl.blocked_id = b) or (bl.blocker_id = b and bl.blocked_id = a)
  );
$$;

create or replace function public.is_blocked_either(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from blocks bl
    where (bl.blocker_id = a and bl.blocked_id = b) or (bl.blocker_id = b and bl.blocked_id = a)
  );
$$;

create or replace function public.has_friendship_row(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from friendships f
    where least(f.requester_id, f.addressee_id) = least(a, b)
      and greatest(f.requester_id, f.addressee_id) = greatest(a, b)
  );
$$;

create or replace function public.is_message_party(mid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from messages m
    where m.id = mid and auth.uid() in (m.sender_id, m.recipient_id)
      and (m.destroy_at is null or m.destroy_at > now())
  );
$$;

-- can the current user download this voice file?
create or replace function public.can_read_voice(path text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from messages m
    where m.audio_path = path
      and (
        m.sender_id = auth.uid()
        or (
          m.recipient_id = auth.uid()
          and (m.unlock_at is null or m.unlock_at <= now())
          and (m.destroy_at is null or m.destroy_at > now())
        )
      )
  );
$$;

-- can the current user delete this voice file? (sender always; recipient once a
-- self-destructing message has been heard)
create or replace function public.can_delete_voice(path text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from messages m
    where m.audio_path = path
      and (
        m.sender_id = auth.uid()
        or (m.recipient_id = auth.uid() and m.self_destruct_seconds is not null and m.heard_at is not null)
      )
  );
$$;

-- ──────────────────────────────────────────────────────────────── RLS ──
alter table public.profiles        enable row level security;
alter table public.friendships     enable row level security;
alter table public.blocks          enable row level security;
alter table public.mutes           enable row level security;
alter table public.messages        enable row level security;
alter table public.reactions       enable row level security;
alter table public.hidden_messages enable row level security;
alter table public.pings           enable row level security;
alter table public.push_tokens     enable row level security;
alter table public.reports         enable row level security;

-- profiles: you can see yourself and anyone you have a friendship or pending
-- request with. Strangers are only found by exact username via find_user().
create policy "profiles readable" on public.profiles for select to authenticated
  using (id = auth.uid() or public.has_friendship_row(id, auth.uid()));
create policy "profiles insert self" on public.profiles for insert to authenticated
  with check (id = auth.uid());
create policy "profiles update self" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- friendships
create policy "friendships read own" on public.friendships for select to authenticated
  using (auth.uid() in (requester_id, addressee_id));
create policy "friendships request" on public.friendships for insert to authenticated
  with check (
    requester_id = auth.uid() and status = 'pending'
    and not public.is_blocked_either(requester_id, addressee_id)
  );
create policy "friendships accept" on public.friendships for update to authenticated
  using (addressee_id = auth.uid()) with check (addressee_id = auth.uid() and status = 'accepted');
create policy "friendships remove" on public.friendships for delete to authenticated
  using (auth.uid() in (requester_id, addressee_id));

-- blocks / mutes: only your own
create policy "blocks own" on public.blocks for all to authenticated
  using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());
create policy "mutes own" on public.mutes for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- messages
create policy "messages read own" on public.messages for select to authenticated
  using (
    auth.uid() in (sender_id, recipient_id)
    and (destroy_at is null or destroy_at > now())
  );
create policy "messages send to friends" on public.messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and public.are_friends(sender_id, recipient_id)
    and audio_path like auth.uid()::text || '/%'
    and heard_at is null and destroy_at is null and transcription is null
    and (unlock_at is null or self_destruct_seconds is null)
  );
create policy "messages unsend" on public.messages for delete to authenticated
  using (sender_id = auth.uid());
-- no update policy: state changes go through the functions below

-- reactions
create policy "reactions read" on public.reactions for select to authenticated
  using (public.is_message_party(message_id));
create policy "reactions add" on public.reactions for insert to authenticated
  with check (user_id = auth.uid() and public.is_message_party(message_id));
create policy "reactions remove" on public.reactions for delete to authenticated
  using (user_id = auth.uid());

-- trash
create policy "hidden own" on public.hidden_messages for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_message_party(message_id));

-- doorbell: friends only, at most one ring per minute per pair
create policy "pings read own" on public.pings for select to authenticated
  using (auth.uid() in (sender_id, recipient_id));
create policy "pings send" on public.pings for insert to authenticated
  with check (
    sender_id = auth.uid()
    and public.are_friends(sender_id, recipient_id)
    and not exists (
      select 1 from public.pings p
      where p.sender_id = auth.uid() and p.recipient_id = pings.recipient_id
        and p.created_at > now() - interval '60 seconds'
    )
  );

create policy "push tokens own" on public.push_tokens for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "reports create" on public.reports for insert to authenticated
  with check (reporter_id = auth.uid());

-- ─────────────────────────────────────────────────────────────── RPCs ──
-- Recipient started playing the message: records heard_at and arms
-- self-destruct (message length + chosen delay, so it can be heard once).
create or replace function public.mark_heard(mid uuid)
returns public.messages language plpgsql security definer set search_path = public as $$
declare m messages;
begin
  update messages set
    heard_at = coalesce(heard_at, now()),
    destroy_at = case
      when self_destruct_seconds is not null and destroy_at is null
        then now() + make_interval(secs => ceil(duration) + self_destruct_seconds)
      else destroy_at end
  where id = mid and recipient_id = auth.uid()
    and (unlock_at is null or unlock_at <= now())
  returning * into m;
  return m;
end $$;

-- Remove a self-destructed message row once its timer has run out.
create or replace function public.destroy_message(mid uuid)
returns void language sql security definer set search_path = public as $$
  delete from messages
  where id = mid and auth.uid() in (sender_id, recipient_id)
    and destroy_at is not null and destroy_at <= now() + interval '2 seconds';
$$;

-- Find someone by exact username (to send a friend request).
create or replace function public.find_user(uname text)
returns setof public.profiles language sql stable security definer set search_path = public as $$
  select p.* from profiles p
  where p.username = lower(uname) and p.id <> auth.uid()
    and not public.is_blocked_either(p.id, auth.uid());
$$;

-- Block = also removes the friendship.
create or replace function public.block_user(target uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into blocks (blocker_id, blocked_id) values (auth.uid(), target) on conflict do nothing;
  delete from friendships
  where least(requester_id, addressee_id) = least(auth.uid(), target)
    and greatest(requester_id, addressee_id) = greatest(auth.uid(), target);
end $$;

-- People you've blocked (their profiles are otherwise hidden from you).
create or replace function public.my_blocks()
returns setof public.profiles language sql stable security definer set search_path = public as $$
  select p.* from blocks b join profiles p on p.id = b.blocked_id where b.blocker_id = auth.uid();
$$;

revoke execute on function public.mark_heard(uuid), public.destroy_message(uuid),
  public.find_user(text), public.block_user(uuid), public.my_blocks() from anon, public;
grant execute on function public.mark_heard(uuid), public.destroy_message(uuid),
  public.find_user(text), public.block_user(uuid), public.my_blocks() to authenticated;

-- ────────────────────────────────────────────────────────────── storage ──
insert into storage.buckets (id, name, public) values ('voice', 'voice', false)
  on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true)
  on conflict (id) do nothing;

create policy "voice upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'voice' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "voice read" on storage.objects for select to authenticated
  using (bucket_id = 'voice' and public.can_read_voice(name));
create policy "voice delete" on storage.objects for delete to authenticated
  using (bucket_id = 'voice' and public.can_delete_voice(name));

create policy "avatar upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatar update own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatar delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ───────────────────────────────────────────────────────────── realtime ──
alter publication supabase_realtime add table
  public.messages, public.reactions, public.pings, public.friendships;
