-- The clinic's places (George, for the clinic, 4 December 2026): the video location is called
-- Virtual everywhere, and Harley Street and Wimbledon are added as clinic locations. Their full
-- addresses and GoHighLevel calendars are filled in under Booking settings when the clinic confirms
-- them. Nothing is removed.

update public.locations set name = 'Virtual' where kind = 'video' and name = 'Online';

insert into public.locations (name, kind)
select 'Harley Street', 'clinic'
where not exists (select 1 from public.locations where lower(name) = 'harley street');

insert into public.locations (name, kind)
select 'Wimbledon', 'clinic'
where not exists (select 1 from public.locations where lower(name) = 'wimbledon');

comment on table public.locations is 'The clinic''s places: Harley Street, Wimbledon and Virtual (by video).';
