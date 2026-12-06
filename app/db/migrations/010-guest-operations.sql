begin;
create function public.ld_guest_create(p_digest text,p_version text,p_character text)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare guest_id uuid;
begin
  insert into ld_guest_sessions(token_digest,assignment_version,character)
    values(p_digest,p_version,p_character) returning id into guest_id;
  insert into ld_guest_events(guest_id,event_type) values(guest_id,'created');
  return guest_id;
end $$;
create function public.ld_guest_append(p_digest text,p_role text,p_turn integer,p_content text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare g public.ld_guest_sessions%rowtype; existing text; n integer;
begin
  select * into g from ld_guest_sessions where token_digest=p_digest for update;
  if not found or g.submitted_at is not null then raise exception 'guest_unavailable'; end if;
  if p_role not in ('student','assistant') or p_turn not between 1 and 100 or length(trim(p_content)) not between 1 and 4000 then raise exception 'invalid_message'; end if;
  select content into existing from ld_guest_messages where guest_id=g.id and turn_index=p_turn and role=p_role;
  if found then if existing=p_content then return; else raise exception 'conflicting_message'; end if; end if;
  select count(*) into n from ld_guest_messages where guest_id=g.id and role='assistant';
  if p_turn<>n+1 then raise exception 'invalid_turn'; end if;
  if p_role='student' and exists(select 1 from ld_guest_messages where guest_id=g.id and turn_index=p_turn)
    or p_role='assistant' and not exists(select 1 from ld_guest_messages where guest_id=g.id and turn_index=p_turn and role='student')
  then raise exception 'invalid_order'; end if;
  insert into ld_guest_messages(guest_id,turn_index,role,content) values(g.id,p_turn,p_role,p_content);
  insert into ld_guest_events(guest_id,event_type) values(g.id,case p_role when 'student' then 'message_saved' else 'reply_saved' end);
  update ld_guest_sessions set updated_at=now() where id=g.id;
end $$;
create function public.ld_guest_save_draft(p_digest text,p_content text)
returns integer language plpgsql security definer set search_path=public,pg_temp as $$
declare g public.ld_guest_sessions%rowtype; n integer;
begin
  select * into g from ld_guest_sessions where token_digest=p_digest for update;
  if not found or g.submitted_at is not null then raise exception 'guest_unavailable'; end if;
  if p_content is null or length(p_content)>10000 then raise exception 'invalid_draft'; end if;
  select coalesce(max(version),0)+1 into n from ld_guest_summary_drafts where guest_id=g.id;
  if n>3 then raise exception 'draft_limit'; end if;
  insert into ld_guest_summary_drafts(guest_id,version,content) values(g.id,n,p_content);
  insert into ld_guest_events(guest_id,event_type) values(g.id,'draft_saved');
  update ld_guest_sessions set updated_at=now() where id=g.id;
  return n;
end $$;
revoke all on function public.ld_guest_create(text,text,text), public.ld_guest_append(text,text,integer,text), public.ld_guest_save_draft(text,text) from public,anon,authenticated;
grant execute on function public.ld_guest_create(text,text,text), public.ld_guest_append(text,text,integer,text), public.ld_guest_save_draft(text,text) to service_role;
commit;
