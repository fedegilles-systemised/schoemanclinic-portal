-- Lab files nobody has matched are kept until a person clears them (Dr Schoeman, 3 December 2026),
-- replacing the 30 days of 24 November. Only a file a PA or admin turned away still has its PDF
-- removed 30 days later: turning it away is the clinic clearing it. A file waiting for a match is
-- never touched, however old. finish_lab_purge takes its list from this function, so it is bound by
-- the same rule.

create or replace function private.stale_lab_files(_days int)
returns table (import_id uuid, storage_path text)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, d.storage_path
  from public.result_imports i
  join public.documents d on d.id = i.document_id
  where i.source_provider is not null
    and i.patient_id is null
    and i.status = 'rejected'
    and d.file_removed_at is null
    and coalesce(i.rejected_at, i.received_at) < now() - make_interval(days => greatest(_days, 1))
  order by i.received_at
  limit 200;
$$;
comment on function private.stale_lab_files(int) is 'Lab files a person turned away long enough ago that their PDF is removed. Files waiting for a match are never listed.';
