-- Letters: written and signed by doctors only, locked once signed, never deleted, and never read by
-- patients.
-- Ids from supabase/seed.sql: Gina (doctor) a..01 / b..01, Eleanor d..01.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create schema t;
create function t.become(_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', _user, 'role', 'authenticated')::text, true);
  set local role authenticated;
end;
$$;
create function t.n(_user uuid, _sql text) returns int language plpgsql as $$
declare result int;
begin
  perform t.become(_user);
  execute format('select count(*) from (%s) q', _sql) into result;
  reset role;
  return result;
end;
$$;
create function t.run(_user uuid, _sql text) returns int language plpgsql as $$
declare affected int;
begin
  perform t.become(_user);
  execute _sql;
  get diagnostics affected = row_count;
  reset role;
  return affected;
end;
$$;
grant usage on schema t to authenticated;
grant execute on all functions in schema t to authenticated;

create function t.gina() returns uuid language sql immutable as $$ select 'a0000000-0000-4000-8000-000000000001'::uuid $$;
create function t.laura() returns uuid language sql immutable as $$ select 'a0000000-0000-4000-8000-000000000002'::uuid $$;
create function t.priya() returns uuid language sql immutable as $$ select 'a0000000-0000-4000-8000-000000000003'::uuid $$;
create function t.eleanor() returns uuid language sql immutable as $$ select 'a0000000-0000-4000-8000-000000000011'::uuid $$;
create function t.s_gina() returns uuid language sql immutable as $$ select 'b0000000-0000-4000-8000-000000000001'::uuid $$;
create function t.s_priya() returns uuid language sql immutable as $$ select 'b0000000-0000-4000-8000-000000000003'::uuid $$;
create function t.p_eleanor() returns uuid language sql immutable as $$ select 'd0000000-0000-4000-8000-000000000001'::uuid $$;

-- Writing a draft -----------------------------------------------------------------------------

select is(
  t.run(t.gina(), format($q$insert into public.letters (patient_id, author_id, title) values (%L, %L, 'After your consultation')$q$, t.p_eleanor(), t.s_gina())),
  1, 'a doctor writes a draft letter');
select throws_ok(
  format($$ select t.run(t.priya(), $q$insert into public.letters (patient_id, author_id, title) values (%L, %L, 'X')$q$) $$, t.p_eleanor(), t.s_priya()),
  '42501', null, 'a PA cannot write a letter');
select throws_ok(
  $$ select t.run('a0000000-0000-4000-8000-000000000007', $q$insert into public.letters (patient_id, author_id, title) values ('d0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000007', 'X')$q$) $$,
  '42501', null, 'a nurse cannot write a letter');
select throws_ok(
  $$ select t.run('a0000000-0000-4000-8000-000000000005', $q$insert into public.letters (patient_id, author_id, title) values ('d0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000005', 'X')$q$) $$,
  '42501', null, 'a health coach cannot write a letter');
select throws_ok(
  format($$ select t.run(t.gina(), $q$insert into public.letters (patient_id, author_id, title) values (%L, %L, 'X')$q$) $$, t.p_eleanor(), t.s_priya()),
  '42501', null, 'nobody writes in someone else''s name');
select throws_ok(
  format($$ select t.run(t.eleanor(), $q$insert into public.letters (patient_id, author_id, title) values (%L, %L, 'X')$q$) $$, t.p_eleanor(), t.s_gina()),
  '42501', null, 'a patient cannot write a letter');
select throws_ok(
  format($$ select t.run(t.gina(), $q$insert into public.letters (patient_id, author_id, title, status) values (%L, %L, 'X', 'signed')$q$) $$, t.p_eleanor(), t.s_gina()),
  '42501', null, 'nobody inserts a letter already signed');

insert into public.clinical_notes (patient_id, author_id, title, body)
select p.id, t.s_gina(), 'Another patient''s note', 'Text' from public.patient_profiles p where p.id <> t.p_eleanor() order by p.id limit 1;
select throws_ok(
  format($$ select t.run(t.gina(), $q$insert into public.letters (patient_id, author_id, note_id, title) values (%L, %L, %L, 'X')$q$) $$,
    t.p_eleanor(), t.s_gina(), (select id from public.clinical_notes where title = 'Another patient''s note')),
  '22023', null, 'a letter cannot use another patient''s note');

create temporary table letter on commit drop as select id from public.letters where title = 'After your consultation';
grant select on letter to authenticated, service_role;

select throws_ok(
  format($$ select t.run(t.gina(), $q$select public.sign_letter(%L)$q$) $$, (select id from letter)),
  '22023', null, 'an empty letter cannot be signed');
select t.run(t.gina(), format($q$update public.letters set content = '{"greeting":"Dear Eleanor,","zzz":{"a":1},"summary":"  "}' where id = %L$q$, (select id from letter)));
select throws_ok(
  format($$ select t.run(t.gina(), $q$select public.sign_letter(%L)$q$) $$, (select id from letter)),
  '22023', null, 'nor one with nothing that would be printed');
select is(
  t.run(t.gina(), format($q$update public.letters set content = '{"greeting":"Dear Eleanor,","summary":"Thank you for coming in."}' where id = %L$q$, (select id from letter))),
  1, 'the author edits her draft');
select is(
  t.run(t.laura(), format($q$update public.letters set title = 'Changed' where id = %L$q$, (select id from letter))),
  0, 'another doctor cannot edit it');
select throws_ok(
  format($$ select t.run(t.laura(), $q$select public.sign_letter(%L)$q$) $$, (select id from letter)),
  '42501', null, 'another doctor cannot sign it');

-- Who reads letters ----------------------------------------------------------------------------

select is(t.n(t.priya(), 'select * from public.letters'), 1, 'a PA reads letters');
select is(t.n(t.laura(), 'select * from public.letters'), 1, 'another doctor reads letters');
select is(t.n(t.eleanor(), 'select * from public.letters'), 0, 'the patient does not read the table');

-- Signing locks the letter ---------------------------------------------------------------------

select lives_ok(
  format($$ select t.run(t.gina(), $q$select public.sign_letter(%L)$q$) $$, (select id from letter)),
  'the author signs');
select ok(
  (select l.status = 'signed' and l.signed_by = t.s_gina() and l.signer_gmc_number = '0000001'
     and l.signer_name = (select full_name from public.profiles where id = t.gina())
     and l.recipient_name = (select first_name || ' ' || last_name from public.patient_profiles where id = t.p_eleanor())
   from public.letters l where l.id = (select id from letter)),
  'the signer and the addressee are copied in at signing');
select is(
  t.run(t.gina(), format($q$update public.letters set title = 'Changed' where id = %L$q$, (select id from letter))),
  0, 'the author cannot change a signed letter');
select throws_ok(
  format($$ update public.letters set title = 'Changed' where id = %L $$, (select id from letter)),
  '42501', null, 'not even the database owner changes a signed letter');
select throws_ok(
  format($$ delete from public.letters where id = %L $$, (select id from letter)),
  '42501', null, 'no letter is deleted');
select throws_ok(
  format($$ select t.run(t.gina(), $q$select public.sign_letter(%L)$q$) $$, (select id from letter)),
  '23505', null, 'a letter is signed once');

-- Archiving a draft ----------------------------------------------------------------------------

select t.run(t.gina(), format($q$insert into public.letters (patient_id, author_id, title, content) values (%L, %L, 'Spare', '{"summary":"x"}')$q$, t.p_eleanor(), t.s_gina()));
select is(
  t.run(t.gina(), $q$update public.letters set archived_at = now() where title = 'Spare'$q$),
  1, 'the author archives a draft');
select throws_ok(
  format($$ select t.run(t.gina(), $q$select public.sign_letter(%L)$q$) $$, (select id from public.letters where title = 'Spare')),
  '22023', null, 'an archived draft cannot be signed');

-- A GMC number is needed --------------------------------------------------------------------

update public.staff_profiles set gmc_number = null where id = t.s_gina();
select t.run(t.gina(), format($q$insert into public.letters (patient_id, author_id, title, content) values (%L, %L, 'No number', '{"summary":"x"}')$q$, t.p_eleanor(), t.s_gina()));
select throws_ok(
  format($$ select t.run(t.gina(), $q$select public.sign_letter(%L)$q$) $$, (select id from public.letters where title = 'No number')),
  '22023', null, 'a doctor with no GMC number cannot sign');
select is(
  t.run('a0000000-0000-4000-8000-000000000006', format($q$update public.staff_profiles set gmc_number = '1234567' where id = %L$q$, t.s_gina())),
  1, 'an admin adds the number');
select lives_ok(
  format($$ select t.run(t.gina(), $q$select public.sign_letter(%L)$q$) $$, (select id from public.letters where title = 'No number')),
  'and then the doctor signs');

select * from finish();
rollback;
