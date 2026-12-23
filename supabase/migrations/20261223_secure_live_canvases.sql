-- InkLink: close the "add yourself to any canvas" hole and allow live drawing.
-- Builds on the existing drawings, drawing_participants, strokes and drawing_invites
-- tables. No rows are changed or deleted. Safe to run twice.
--
-- To undo the policy changes, recreate what this removes:
--   create policy "insert self" on drawing_participants for insert to authenticated
--     with check (auth.uid() = user_id);
--   create policy "drawing_participants_insert_owner_or_member" on drawing_participants
--     for insert to authenticated with check (user_id = auth.uid() or is_drawing_owner(drawing_id));
--   create policy "insert profile on signup" on profiles for insert with check (true);

-- 1. Joining only works through an invite ----------------------------------
-- These let any signed-in person add themselves to a canvas if they knew its id.
-- Owners can still add people, and join_drawing_by_invite() handles links.
drop policy if exists "insert self" on public.drawing_participants;
drop policy if exists "drawing_participants_insert_owner_or_member" on public.drawing_participants;

-- This let anyone, even signed out, create a profile for someone else.
-- The on_auth_user_created trigger already creates profiles.
drop policy if exists "insert profile on signup" on public.profiles;

-- Everyone on a canvas can see who else is on it, not just the owner.
drop policy if exists "members see each other" on public.drawing_participants;
create policy "members see each other" on public.drawing_participants
  for select to authenticated using (public.is_drawing_member(drawing_id));

-- One link per canvas, so pressing Share again gives the same one.
create or replace function public.create_drawing_invite(drawing_uuid uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  invite_token uuid;
begin
  perform 1 from public.drawings
    where id = drawing_uuid and owner_id = auth.uid() for update;
  if not found then
    raise exception 'Only the owner can share this canvas.';
  end if;
  select token into invite_token from public.drawing_invites
    where drawing_id = drawing_uuid order by created_at limit 1;
  if invite_token is null then
    insert into public.drawing_invites (drawing_id, created_by)
      values (drawing_uuid, auth.uid()) returning token into invite_token;
  end if;
  return invite_token;
end $$;

create or replace function public.join_drawing_by_invite(invite_token uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Sign in to join this canvas.';
  end if;
  -- Locking the canvas stops two people taking the last spot at once.
  select d.id into target from public.drawings d
    join public.drawing_invites i on i.drawing_id = d.id
    where i.token = invite_token for update of d;
  if target is null then
    raise exception 'This link does not work anymore.';
  end if;
  if public.is_drawing_owner(target) or public.is_drawing_member(target) then
    return target;
  end if;
  if (select count(*) from public.drawing_participants where drawing_id = target) >= 8 then
    raise exception 'This canvas is full.';
  end if;
  insert into public.drawing_participants (drawing_id, user_id, role)
    values (target, me, 'participant');
  return target;
end $$;

-- 2. Strokes ---------------------------------------------------------------
alter table public.strokes add column if not exists seq bigint generated always as identity;
create index if not exists strokes_drawing_seq on public.strokes (drawing_id, seq);
alter table public.strokes alter column user_id set default auth.uid();

alter table public.strokes drop constraint if exists strokes_sane;
alter table public.strokes add constraint strokes_sane check (
  color ~ '^#[0-9A-Fa-f]{6}$'
  and stroke_width > 0 and stroke_width <= 100
  and jsonb_typeof(points) = 'array'
  and jsonb_array_length(points) between 1 and 5000
) not valid; -- checks new strokes and leaves old ones alone

create or replace function public.touch_drawing()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.drawings set updated_at = now() where id = new.drawing_id;
  return new;
end $$;
drop trigger if exists strokes_touch_drawing on public.strokes;
create trigger strokes_touch_drawing after insert on public.strokes
  for each row execute function public.touch_drawing();

-- 3. Live drawing ----------------------------------------------------------
-- Channels are named "drawing:<id>" and follow the same rule as the canvas.
create or replace function public.can_use_channel(topic text)
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if topic !~ '^drawing:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
    return false;
  end if;
  return public.is_drawing_owner(substr(topic, 9)::uuid)
      or public.is_drawing_member(substr(topic, 9)::uuid);
end $$;

drop policy if exists "inklink: listen to your canvases" on realtime.messages;
create policy "inklink: listen to your canvases" on realtime.messages
  for select to authenticated
  using (extension in ('broadcast', 'presence') and public.can_use_channel((select realtime.topic())));
drop policy if exists "inklink: draw live on your canvases" on realtime.messages;
create policy "inklink: draw live on your canvases" on realtime.messages
  for insert to authenticated
  with check (extension in ('broadcast', 'presence') and public.can_use_channel((select realtime.topic())));

-- 4. Signed-out visitors can't call any of these ---------------------------
revoke execute on function
  public.create_drawing_invite(uuid), public.join_drawing_by_invite(uuid),
  public.is_drawing_member(uuid), public.is_drawing_owner(uuid),
  public.user_can_access_drawing(uuid), public.can_use_channel(text),
  public.handle_new_user(), public.touch_drawing()
  from public, anon;
grant execute on function
  public.create_drawing_invite(uuid), public.join_drawing_by_invite(uuid),
  public.is_drawing_member(uuid), public.is_drawing_owner(uuid),
  public.user_can_access_drawing(uuid), public.can_use_channel(text)
  to authenticated;
revoke execute on function public.handle_new_user(), public.touch_drawing() from authenticated;

alter function public.handle_new_user() set search_path = '';
alter function public.update_updated_at() set search_path = '';
alter function public.update_updated_at_column() set search_path = '';
