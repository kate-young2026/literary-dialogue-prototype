import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

test('임시 저장 구조는 토큰 해시와 기록을 보관하고 학생 역할의 직접 접근을 막는다', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create table public.ld_sessions (id uuid primary key);`);
    await db.exec(await readFile(new URL('../db/migrations/008-guest-storage.sql', import.meta.url), 'utf8'));
    const guest = await db.query(`insert into ld_guest_sessions(token_digest,assignment_version,character)
      values ($1,'demo-v1','지민') returning id`, ['a'.repeat(64)]);
    const id=guest.rows[0].id;
    await db.query(`insert into ld_guest_messages(guest_id,turn_index,role,content) values ($1,1,'student','질문')`,[id]);
    await assert.rejects(db.query(`insert into ld_guest_sessions(token_digest,assignment_version,character) values ('raw-cookie','demo-v1','지민')`));
    await assert.rejects(db.query(`insert into ld_guest_messages(guest_id,turn_index,role,content) values ($1,1,'student','중복')`,[id]));
    await db.exec('set role authenticated');
    await assert.rejects(db.query('select * from public.ld_guest_messages'));
    await db.exec('reset role; set role service_role');
    const result=await db.query('select content from public.ld_guest_messages');
    assert.equal(result.rows[0].content,'질문');
  } finally { await db.close(); }
});
