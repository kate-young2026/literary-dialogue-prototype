import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

test('임시 대화 이전은 과제와 소속을 확인하고 한 번만 원자적으로 제출한다', async () => {
  const db=new PGlite();
  const ids={teacher:'11111111-1111-4111-8111-111111111111',student:'22222222-2222-4222-8222-222222222222',other:'33333333-3333-4333-8333-333333333333',klass:'44444444-4444-4444-8444-444444444444',assignment:'55555555-5555-4555-8555-555555555555'};
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create schema storage;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$select null::uuid$$;
      create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
      create function storage.foldername(p text) returns text[] language sql immutable as $$select (string_to_array(p,'/'))[1:array_length(string_to_array(p,'/'),1)-1]$$;
      create table public.literary_works(id bigint primary key,title text,author text);
      create table public.ld_student_code_ledger(id bigint primary key,student_id uuid,class_id uuid,revoked_at timestamptz);
      create table public.ld_student_code_sessions(session_id uuid primary key,credential_id bigint,student_id uuid);`);
    await db.exec(await readFile(new URL('../db/schema.sql',import.meta.url),'utf8'));
    await db.exec(await readFile(new URL('../db/migrations/008-guest-storage.sql',import.meta.url),'utf8'));
    await db.exec(await readFile(new URL('../db/migrations/009-guest-transfer.sql',import.meta.url),'utf8'));
    await db.exec(await readFile(new URL('../db/migrations/010-guest-operations.sql',import.meta.url),'utf8'));
    await db.exec(`insert into auth.users values ('${ids.teacher}'),('${ids.student}'),('${ids.other}');
      insert into ld_profiles values ('${ids.teacher}','교사','teacher'),('${ids.student}','학생','student'),('${ids.other}','다른 학생','student');
      insert into ld_classes(id,teacher_id,name) values ('${ids.klass}','${ids.teacher}','1반');
      insert into ld_memberships values ('${ids.klass}','${ids.student}');
      insert into ld_student_code_ledger values (1,'${ids.student}','${ids.klass}',null);
      insert into ld_student_code_sessions values ('66666666-6666-4666-8666-666666666666',1,'${ids.student}');
      insert into literary_works values (1,'관내분실','김초엽');
      insert into ld_assignments(id,class_id,work_id,title,prompt,material,rubric_confirmed,published)
      values ('${ids.assignment}','${ids.klass}',1,'관내분실: 서사 갈래의 형상화','지민이 어머니의 마인드를 찾지 못했다면 어머니를 이해하는 방법은 어떻게 달라졌을까요?',
      jsonb_build_object('summary','미래 도서관에서 지민은 어머니 은하의 마인드가 분실된 사실을 알게 되고, 어머니의 삶을 찾아가며 자신이 알지 못했던 모습을 마주한다. 마인드가 고인과 동일한지는 작품 속 논쟁적인 질문이다.'),true,true);
      insert into ld_guest_sessions(token_digest,assignment_version,character) values (repeat('a',64),'pilot-demo-2026-12-v1','지민');
      insert into ld_guest_messages(guest_id,turn_index,role,content) select id,n,'student','질문' from ld_guest_sessions cross join generate_series(1,10) n;
      insert into ld_guest_messages(guest_id,turn_index,role,content) select id,n,'assistant','답변' from ld_guest_sessions cross join generate_series(1,9) n;`);
    const transfer=student=>db.query('select ld_transfer_guest($1,$2,$3,$4,$5,$6,$7) id',['a'.repeat(64),student,'66666666-6666-4666-8666-666666666666',ids.klass,ids.assignment,'요약',2]);
    await assert.rejects(transfer(ids.other));
    await assert.rejects(transfer(ids.student));
    await assert.rejects(db.query("select ld_guest_append($1,'student',11,'다음')",['a'.repeat(64)]));
    await db.query("select ld_guest_save_draft($1,'초안')",['a'.repeat(64)]);
    assert.equal((await db.query('select count(*)::int n from ld_sessions')).rows[0].n,0);
    await db.exec("insert into ld_guest_messages(guest_id,turn_index,role,content) select id,10,'assistant','답변' from ld_guest_sessions");
    const first=(await transfer(ids.student)).rows[0].id;
    assert.equal((await transfer(ids.student)).rows[0].id,first);
    assert.equal((await db.query('select count(*)::int n from ld_messages')).rows[0].n,20);
    assert.equal((await db.query('select count(*)::int n from ld_submissions')).rows[0].n,1);
    assert.equal((await db.query('select count(*)::int n from ld_summary_draft_versions')).rows[0].n,1);
    await assert.rejects(db.query("select ld_guest_save_draft($1,'제출 후')",['a'.repeat(64)]));
    await db.exec('set role authenticated');
    await assert.rejects(transfer(ids.student));
  } finally {await db.close();}
});
