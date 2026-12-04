-- Electronic signature of documents: asked by the team, signed by the patient or a guardian who can act.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create function pg_temp.become(_user uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', _user, 'role', 'authenticated')::text, true);
  set local role authenticated;
end;
$$;

select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid = 'public.document_signatures'::regclass), 'row-level security is on and forced');
select ok(not has_table_privilege('authenticated', 'public.document_signatures', 'insert'), 'requests are not written directly');
select ok(not has_table_privilege('authenticated', 'public.document_signatures', 'update'), 'signatures are not changed directly');
select ok(not has_function_privilege('anon', 'public.sign_document(uuid, text)', 'execute'), 'nobody signed out can sign');

-- A PA asks; an unshared document becomes shared.
select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select lives_ok($$ select public.request_signature('13000000-0000-4000-8000-000000000003', repeat('a', 64)) $$, 'a PA asks for a signature');
select throws_ok($$ select public.request_signature('13000000-0000-4000-8000-000000000003', repeat('a', 64)) $$, '23505', null, 'not twice while it waits');
select throws_ok($$ select public.request_signature('13000000-0000-4000-8000-000000000001', 'not-a-hash') $$, '22023', null, 'the fingerprint must be a SHA-256');
reset role;
select ok((select shared_with_patient from public.documents where id = '13000000-0000-4000-8000-000000000003'), 'the document is shared with the patient');

-- Only the patient (or a guardian who can act) signs.
select pg_temp.become('a0000000-0000-4000-8000-000000000012');
select is((select count(*)::int from public.document_signatures where document_id = '13000000-0000-4000-8000-000000000003'), 0, 'another patient sees nothing');
select throws_ok($$ select public.sign_document((select id from public.document_signatures limit 1), 'Thomas Reed') $$, '42501', null, 'nor can they sign');
reset role;
select pg_temp.become('a0000000-0000-4000-8000-000000000005');
select throws_ok($$ select public.request_signature('13000000-0000-4000-8000-000000000001', repeat('b', 64)) $$, '42501', null, 'a longevity coach cannot ask');
reset role;

select pg_temp.become('a0000000-0000-4000-8000-000000000011');
select throws_ok(
  $$ select public.sign_document((select id from public.document_signatures where document_id = '13000000-0000-4000-8000-000000000003'), ' ') $$,
  '22023', null, 'a name is needed'
);
select lives_ok(
  $$ select public.sign_document((select id from public.document_signatures where document_id = '13000000-0000-4000-8000-000000000003'), 'Eleanor Hart') $$,
  'the patient signs'
);
select is((select signer_role from public.document_signatures where document_id = '13000000-0000-4000-8000-000000000003'), 'patient', 'as the patient');
select throws_ok(
  $$ select public.sign_document((select id from public.document_signatures where document_id = '13000000-0000-4000-8000-000000000003'), 'Eleanor Hart') $$,
  '23505', null, 'only once'
);
reset role;

select pg_temp.become('a0000000-0000-4000-8000-000000000003');
select throws_ok(
  $$ select public.withdraw_signature((select id from public.document_signatures where document_id = '13000000-0000-4000-8000-000000000003')) $$,
  '22023', null, 'a signed request cannot be withdrawn'
);
reset role;
select ok(exists (select 1 from public.audit_log where entity = 'document_signatures'), 'requests and signatures are in the audit log');

select * from finish();
rollback;
