-- Apply after 008 on a verified test project. Invoke only from the trusted server.
begin;
create or replace function public.ld_transfer_guest(
  p_digest text, p_student uuid, p_code_session uuid, p_class uuid, p_assignment uuid,
  p_summary text, p_count integer
) returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare g public.ld_guest_sessions%rowtype; a public.ld_assignments%rowtype;
  new_session uuid; m record; n integer; bad integer;
begin
  -- Serialize against code reissue; a still-valid Auth token alone is insufficient.
  perform 1 from public.ld_student_code_sessions s
    join public.ld_student_code_ledger l on l.id=s.credential_id and l.student_id=s.student_id
    where s.session_id=p_code_session and s.student_id=p_student and l.revoked_at is null
      and l.class_id=p_class for update of l;
  if not found then raise exception 'code_session_invalid'; end if;
  select * into g from public.ld_guest_sessions where token_digest=p_digest for update;
  if not found then raise exception 'guest_not_found'; end if;
  if g.submitted_session_id is not null then
    if exists(select 1 from public.ld_sessions where id=g.submitted_session_id and student_id=p_student and assignment_id=p_assignment)
       and exists(select 1 from public.ld_submissions where session_id=g.submitted_session_id and version=1 and content=p_summary)
    then return g.submitted_session_id; end if;
    raise exception 'already_submitted';
  end if;
  if not exists(select 1 from public.ld_memberships where student_id=p_student and class_id=p_class) then raise exception 'membership'; end if;
  select * into a from public.ld_assignments where id=p_assignment and class_id=p_class and published and rubric_confirmed;
  if not found or g.assignment_version <> 'pilot-demo-2026-12-v1'
     or a.title <> '관내분실: 서사 갈래의 형상화'
     or a.prompt <> '지민이 어머니의 마인드를 찾지 못했다면 어머니를 이해하는 방법은 어떻게 달라졌을까요?'
     or coalesce(a.material->>'summary','') <> '미래 도서관에서 지민은 어머니 은하의 마인드가 분실된 사실을 알게 되고, 어머니의 삶을 찾아가며 자신이 알지 못했던 모습을 마주한다. 마인드가 고인과 동일한지는 작품 속 논쟁적인 질문이다.'
     or a.standard_code <> '10공국1-05-02'
     or not exists(select 1 from public.literary_works where id=a.work_id and title='관내분실' and author='김초엽')
  then raise exception 'assignment_mismatch'; end if;
  if p_summary is null or length(trim(p_summary))=0 or length(p_summary)>10000 or p_count not between 1 and 300 then raise exception 'invalid_summary'; end if;
  select count(*) into n from public.ld_guest_messages where guest_id=g.id and role='student';
  select count(*) into bad from public.ld_guest_messages x where x.guest_id=g.id and
    (x.turn_index>n or not exists(select 1 from public.ld_guest_messages y where y.guest_id=g.id and y.turn_index=x.turn_index and y.role<>x.role));
  if n<10 or n>100 or bad<>0 or (select count(*) from public.ld_guest_messages where guest_id=g.id)<>n*2
     or exists(select 1 from generate_series(1,n) i where not exists(select 1 from public.ld_guest_messages where guest_id=g.id and turn_index=i and role='student'))
  then raise exception 'incomplete_conversation'; end if;
  if exists(select 1 from public.ld_sessions where assignment_id=p_assignment and student_id=p_student) then raise exception 'existing_session'; end if;
  insert into public.ld_sessions(assignment_id,student_id,character) values(p_assignment,p_student,g.character) returning id into new_session;
  for m in select * from public.ld_guest_messages where guest_id=g.id order by turn_index, case role when 'student' then 0 else 1 end loop
    insert into public.ld_messages(session_id,turn_index,role,content,created_at) values(new_session,m.turn_index,m.role,m.content,m.created_at);
  end loop;
  insert into public.ld_summary_draft_versions(session_id,version,content,created_at)
    select new_session,version,content,created_at from public.ld_guest_summary_drafts where guest_id=g.id order by version;
  insert into public.ld_submissions(session_id,version,content,character_count) values(new_session,1,p_summary,p_count);
  update public.ld_guest_sessions set submitted_session_id=new_session,submitted_at=now(),updated_at=now() where id=g.id;
  insert into public.ld_guest_events(guest_id,event_type) values(g.id,'submitted');
  return new_session;
end $$;
revoke all on function public.ld_transfer_guest(text,uuid,uuid,uuid,uuid,text,integer) from public,anon,authenticated;
grant execute on function public.ld_transfer_guest(text,uuid,uuid,uuid,uuid,text,integer) to service_role;
commit;
