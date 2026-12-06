-- Apply only after reviewing the target test database and school policy.
-- This version handles submitted sessions without recordings. Anonymous unsubmitted
-- sessions and any session containing audio are deliberately excluded.
begin;
create table public.ld_retention_requests (
 id uuid primary key default gen_random_uuid(),
 session_id uuid not null,
 teacher_id uuid not null references public.ld_profiles(id),
 snapshot text not null,
 details jsonb not null,
 status text not null default 'pending' check(status in ('pending','approved','complete','changed','failed','cancelled')),
 created_at timestamptz not null default now(),
 approved_at timestamptz,
 completed_at timestamptz
);
alter table public.ld_retention_requests enable row level security;
revoke all on public.ld_retention_requests from public,anon,authenticated;

-- Full row snapshots are hashed, not stored. Linked guest data is included.
create function public.ld_retention_snapshot(p_session uuid) returns text
language sql security definer set search_path=public,pg_temp as $$
 select md5(coalesce(string_agg(kind||':'||rowdata::text, E'\n' order by kind,rowdata::text),''))
 from (
  select 'session' kind,to_jsonb(s) rowdata from ld_sessions s where s.id=p_session
  union all select 'message',to_jsonb(x) from ld_messages x where x.session_id=p_session
  union all select 'recording',to_jsonb(x) from ld_recordings x where x.session_id=p_session
  union all select 'voice_object',to_jsonb(x) from storage.objects x join ld_sessions s on split_part(x.name,'/',1)=s.student_id::text and split_part(x.name,'/',2)=s.id::text where x.bucket_id='ld-voice' and s.id=p_session
  union all select 'assignment',to_jsonb(a) from ld_assignments a join ld_sessions s on s.assignment_id=a.id where s.id=p_session
  union all select 'class',to_jsonb(c) from ld_classes c join ld_assignments a on a.class_id=c.id join ld_sessions s on s.assignment_id=a.id where s.id=p_session
  union all select 'student_details',to_jsonb(d) from ld_student_details d join ld_sessions s on s.student_id=d.user_id where s.id=p_session
  union all select 'report',to_jsonb(x) from ld_reports x where x.session_id=p_session
  union all select 'exception',to_jsonb(x) from ld_turn_exceptions x where x.session_id=p_session
  union all select 'submission',to_jsonb(x) from ld_submissions x where x.session_id=p_session
  union all select 'draft',to_jsonb(x) from ld_summary_drafts x where x.session_id=p_session
  union all select 'draft_version',to_jsonb(x) from ld_summary_draft_versions x where x.session_id=p_session
  union all select 'feedback',to_jsonb(x) from ld_feedback x join ld_submissions s on s.id=x.submission_id where s.session_id=p_session
  union all select 'teacher_draft',to_jsonb(x) from ld_teacher_feedback_drafts x join ld_submissions s on s.id=x.submission_id where s.session_id=p_session
  union all select 'ai_draft',to_jsonb(x) from ld_ai_drafts x join ld_submissions s on s.id=x.submission_id where s.session_id=p_session
  union all select 'guest',to_jsonb(x) from ld_guest_sessions x where x.submitted_session_id=p_session
  union all select 'guest_message',to_jsonb(x) from ld_guest_messages x join ld_guest_sessions g on g.id=x.guest_id where g.submitted_session_id=p_session
  union all select 'guest_draft',to_jsonb(x) from ld_guest_summary_drafts x join ld_guest_sessions g on g.id=x.guest_id where g.submitted_session_id=p_session
  union all select 'guest_event',to_jsonb(x) from ld_guest_events x join ld_guest_sessions g on g.id=x.guest_id where g.submitted_session_id=p_session
 ) rows
$$;
create function public.ld_retention_candidates() returns table(session_id uuid,started_at timestamptz,assignment_title text,class_name text,student_name text,student_number text,has_audio boolean)
language sql security definer set search_path=public,pg_temp as $$
 select s.id,coalesce(g.created_at,s.created_at),a.title,c.name,coalesce(d.student_name,''),coalesce(d.student_number,''),
 (exists(select 1 from ld_recordings r where r.session_id=s.id) or exists(select 1 from storage.objects x where x.bucket_id='ld-voice' and split_part(x.name,'/',1)=s.student_id::text and split_part(x.name,'/',2)=s.id::text))
 from ld_sessions s join ld_assignments a on a.id=s.assignment_id join ld_classes c on c.id=a.class_id
 left join ld_guest_sessions g on g.submitted_session_id=s.id
 left join ld_student_details d on d.user_id=s.student_id
 where c.teacher_id=auth.uid() and exists(select 1 from ld_profiles p where p.id=auth.uid() and p.role='teacher')
 and coalesce(g.created_at,s.created_at)<=now()-interval '1 year'
 order by 2
$$;
create function public.ld_retention_prepare(p_session uuid) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare item record; request_id uuid; detail jsonb;
begin
 select * into item from ld_retention_candidates() where session_id=p_session;
 if not found then raise exception 'not eligible'; end if;
 if item.has_audio then raise exception 'audio requires separate storage deletion'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_session::text,0));
 perform 1 from ld_sessions where id=p_session for update;
 detail=jsonb_build_object('session_id',p_session,'started_at',item.started_at,'assignment_title',item.assignment_title,
  'messages',(select count(*) from ld_messages where session_id=p_session),
  'submissions',(select count(*) from ld_submissions where session_id=p_session),
  'drafts',(select count(*) from ld_summary_draft_versions where session_id=p_session)+(select count(*) from ld_summary_drafts where session_id=p_session),
  'feedback',(select count(*) from ld_feedback f join ld_submissions s on s.id=f.submission_id where s.session_id=p_session),
  'reports',(select count(*) from ld_reports where session_id=p_session),
  'linked_guest',(select count(*) from ld_guest_sessions where submitted_session_id=p_session),
  'audio',false,'backup','별도 확인 필요');
 insert into ld_retention_requests(session_id,teacher_id,snapshot,details)
 values(p_session,auth.uid(),ld_retention_snapshot(p_session),detail) returning id into request_id;
 return detail||jsonb_build_object('request_id',request_id,'class_name',item.class_name,'student_name',item.student_name,'student_number',item.student_number);
end $$;
create function public.ld_retention_approve(p_request uuid) returns boolean
language plpgsql security definer set search_path=public,pg_temp as $$
declare r ld_retention_requests%rowtype;
begin
 select * into r from ld_retention_requests where id=p_request and teacher_id=auth.uid() and status='pending' for update;
 if not found or not exists(select 1 from ld_retention_candidates() where session_id=r.session_id and not has_audio) then raise exception 'not eligible'; end if;
 perform pg_advisory_xact_lock(hashtextextended(r.session_id::text,0));
 perform 1 from ld_sessions where id=r.session_id for update;
 if ld_retention_snapshot(r.session_id)<>r.snapshot then update ld_retention_requests set status='changed' where id=r.id; return false; end if;
 update ld_retention_requests set status='approved',approved_at=now() where id=r.id;
 return true;
end $$;
create function public.ld_retention_status() returns table(id uuid,details jsonb,status text,created_at timestamptz,approved_at timestamptz,completed_at timestamptz)
language sql security definer set search_path=public,pg_temp as $$
 select r.id,r.details,r.status,r.created_at,r.approved_at,r.completed_at from ld_retention_requests r
 where r.teacher_id=auth.uid() and exists(select 1 from ld_profiles p where p.id=auth.uid() and p.role='teacher')
 order by r.created_at desc limit 100
$$;
create function public.ld_retention_cancel(p_request uuid) returns boolean
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 update ld_retention_requests set status='cancelled' where id=p_request and teacher_id=auth.uid() and status='pending'
  and exists(select 1 from ld_profiles p where p.id=auth.uid() and p.role='teacher');
 return found;
end $$;
create function public.ld_retention_run() returns integer
language plpgsql security definer set search_path=public,pg_temp as $$
declare r record; n integer:=0;
begin
 if not exists(select 1 from ld_retention_requests where status='approved') then return 0; end if;
 perform set_config('lock_timeout','3s',true);
 -- Prevent changes between fingerprint verification and deletion, including
 -- inserts into child tables and edits of already existing draft rows.
 lock table ld_sessions,ld_messages,ld_recordings,ld_reports,ld_turn_exceptions,
  ld_submissions,ld_summary_drafts,ld_summary_draft_versions,ld_feedback,
  ld_teacher_feedback_drafts,ld_ai_drafts,ld_guest_sessions,ld_guest_messages,
  ld_guest_summary_drafts,ld_guest_events,ld_assignments,ld_classes,ld_student_details,storage.objects
  in share row exclusive mode;
 for r in select * from ld_retention_requests where status='approved' order by approved_at limit 10 for update skip locked loop
  begin
   perform pg_advisory_xact_lock(hashtextextended(r.session_id::text,0));
   perform 1 from ld_sessions where id=r.session_id for update;
   perform 1 from ld_submissions where session_id=r.session_id for update;
   perform 1 from ld_guest_sessions where submitted_session_id=r.session_id for update;
   -- Audio is always blocked; storage and database cannot share a transaction.
   if not found and not exists(select 1 from ld_sessions where id=r.session_id) then
    update ld_retention_requests set status='changed' where id=r.id; continue;
   end if;
   if exists(select 1 from ld_recordings where session_id=r.session_id)
      or exists(select 1 from storage.objects x join ld_sessions s on split_part(x.name,'/',1)=s.student_id::text and split_part(x.name,'/',2)=s.id::text where x.bucket_id='ld-voice' and s.id=r.session_id)
      or not exists(select 1 from ld_sessions s join ld_assignments a on a.id=s.assignment_id join ld_classes c on c.id=a.class_id left join ld_guest_sessions g on g.submitted_session_id=s.id where s.id=r.session_id and c.teacher_id=r.teacher_id and coalesce(g.created_at,s.created_at)<=now()-interval '1 year')
      or ld_retention_snapshot(r.session_id)<>r.snapshot then
    update ld_retention_requests set status='changed' where id=r.id; continue;
   end if;
   delete from ld_guest_events where guest_id in(select id from ld_guest_sessions where submitted_session_id=r.session_id);
   delete from ld_guest_messages where guest_id in(select id from ld_guest_sessions where submitted_session_id=r.session_id);
   delete from ld_guest_summary_drafts where guest_id in(select id from ld_guest_sessions where submitted_session_id=r.session_id);
   delete from ld_guest_sessions where submitted_session_id=r.session_id;
   delete from ld_reports where session_id=r.session_id;
   delete from ld_messages where session_id=r.session_id;
   delete from ld_turn_exceptions where session_id=r.session_id;
   delete from ld_summary_drafts where session_id=r.session_id;
   delete from ld_summary_draft_versions where session_id=r.session_id;
   delete from ld_ai_drafts where submission_id in(select id from ld_submissions where session_id=r.session_id);
   delete from ld_teacher_feedback_drafts where submission_id in(select id from ld_submissions where session_id=r.session_id);
   delete from ld_feedback where submission_id in(select id from ld_submissions where session_id=r.session_id);
   delete from ld_submissions where session_id=r.session_id;
   delete from ld_sessions where id=r.session_id;
   update ld_retention_requests set status='complete',completed_at=now() where id=r.id;
   n:=n+1;
  exception when others then
   update ld_retention_requests set status='failed' where id=r.id;
  end;
 end loop;
 return n;
end $$;
revoke all on function public.ld_retention_snapshot(uuid),public.ld_retention_candidates(),public.ld_retention_prepare(uuid),public.ld_retention_approve(uuid),public.ld_retention_status(),public.ld_retention_cancel(uuid),public.ld_retention_run() from public,anon,authenticated;
grant execute on function public.ld_retention_candidates(),public.ld_retention_prepare(uuid),public.ld_retention_approve(uuid),public.ld_retention_status(),public.ld_retention_cancel(uuid) to authenticated;
grant execute on function public.ld_retention_run() to service_role;
commit;
