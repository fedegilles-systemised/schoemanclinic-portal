-- Signing off and releasing results are two steps. Ids from supabase/seed.sql.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create schema t;
create function t.run(_user uuid, _sql text) returns int language plpgsql as $$
declare affected int;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', _user, 'role', 'authenticated')::text, true);
  set local role authenticated;
  execute _sql;
  get diagnostics affected = row_count;
  reset role;
  return affected;
end;
$$;
create function t.n(_user uuid, _sql text) returns int language plpgsql as $$
declare result int;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', _user, 'role', 'authenticated')::text, true);
  set local role authenticated;
  execute format('select count(*) from (%s) q', _sql) into result;
  reset role;
  return result;
end;
$$;
grant usage on schema t to authenticated;
grant execute on all functions in schema t to authenticated;

-- Amira's report waiting for review. Doctors a...0001 (Gina) and a...0002; patient a...0013.
\set report '14000000-0000-4000-8000-000000000011'
\set amira 'a0000000-0000-4000-8000-000000000013'

select throws_ok(
  format($q$select t.run('a0000000-0000-4000-8000-000000000003', %L)$q$, format('select public.sign_report(%L, %L)', :'report', 'no_action')),
  '42501', null, 'a PA cannot sign off');
select throws_ok(
  format($q$select t.run('a0000000-0000-4000-8000-000000000001', %L)$q$, format('select public.release_report(%L)', :'report')),
  '22023', null, 'a report that is not signed off is not released without a sign-off');

select is(t.run('a0000000-0000-4000-8000-000000000001', format('select public.sign_report(%L, %L)', :'report', 'no_action')), 1, 'a doctor signs off');
select is((select status::text || ' ' || coalesce(released_at::text, 'hidden') from public.lab_reports where id = :'report'), 'reviewed hidden', 'signed off and still hidden');
select is(t.n(:'amira', format('select * from public.lab_reports where id = %L', :'report')), 0, 'the patient does not see it');
select is(t.n(:'amira', format('select * from public.results where lab_report_id = %L', :'report')), 0, 'nor its values');
select is(t.n(:'amira', format('select * from public.lab_report_signoffs where report_id = %L', :'report')), 0, 'nor the sign-off');
select throws_ok(
  format($q$select t.run('a0000000-0000-4000-8000-000000000001', %L)$q$, format('select public.sign_report(%L, %L)', :'report', 'no_action')),
  '23505', null, 'it is signed off once');
select throws_ok(
  format($q$select t.run('a0000000-0000-4000-8000-000000000001', %L)$q$, format('select public.release_report(%L, null, %L)', :'report', 'no_action')),
  '23505', null, 'releasing a signed report takes no second sign-off');
select throws_ok(
  format($q$select t.run('a0000000-0000-4000-8000-000000000003', %L)$q$, format('select public.release_report(%L)', :'report')),
  '42501', null, 'a PA cannot release');

select is(t.run('a0000000-0000-4000-8000-000000000002', format('select public.release_report(%L, %L)', :'report', 'We talked about this today.')), 1, 'another doctor releases it');
select is(
  (select reviewed_by::text || ' ' || released_by::text from public.lab_reports where id = :'report'),
  'b0000000-0000-4000-8000-000000000001 b0000000-0000-4000-8000-000000000002', 'who signed and who released are both kept');
select is(t.n(:'amira', format('select * from public.lab_reports where id = %L and patient_comment is not null', :'report')), 1, 'now the patient sees it, with the note');

select * from finish();
rollback;
