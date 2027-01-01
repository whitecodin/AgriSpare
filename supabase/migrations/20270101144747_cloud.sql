create extension if not exists postgis with schema extensions;
create extension if not exists pg_cron;
create index geo_shop on agri.addresses using gist((extensions.st_setsrid(extensions.st_makepoint(lng,lat),4326)::extensions.geography));
create or replace function agri.distance_km(a float,b float,c float,d float) returns float language sql immutable strict set search_path=extensions as $$
 select st_distance(st_setsrid(st_makepoint(b,a),4326)::geography,st_setsrid(st_makepoint(d,c),4326)::geography)/1000$$;
create function public.agri_catalog(a float,b float) returns jsonb language sql security definer set search_path='' as $$select agri.catalog(a,b)$$;
create function public.agri_action(op text,j jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if op='dashboard' and not exists(select from agri.profiles where id=auth.uid()) then return '{}'::jsonb;end if;
 return agri.run(auth.uid(),op,j);
end$$;
revoke all on function public.agri_action(text,jsonb), public.agri_catalog(float,float) from public,anon,authenticated;
grant execute on function public.agri_catalog(float,float) to anon,authenticated;
grant execute on function public.agri_action(text,jsonb) to authenticated;
select cron.schedule('agrispare-expiry','* * * * *','select agri.expire_orders()');
select cron.schedule('agrispare-rate-clean','0 * * * *','delete from agri.limits where bucket < now()-interval ''1 day''');
alter publication supabase_realtime add table agri.notifications;
grant usage on schema agri to authenticated;
grant select on agri.notifications to authenticated;
create policy own_alerts on agri.notifications for select to authenticated using(owner=(select auth.uid()));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('agri-files','agri-files',false,5242880,array['image/webp']);
create function agri.may_read(f text) returns boolean language sql security definer set search_path='' as $$
 select exists(select from agri.part_images where src=f)
 or (auth.uid() is not null and (split_part(f,'/',1)=auth.uid()::text
 or exists(select from agri.service_requests where photo=f and tech=auth.uid())
 or exists(select from agri.identification_requests where photo=f and technician=auth.uid())
 or exists(select from agri.profiles where id=auth.uid() and role='admin' and not blocked)))$$;
revoke all on function agri.may_read(text) from public;
grant execute on function agri.may_read(text) to authenticated,anon;
grant usage on schema agri to anon;
create policy agri_read on storage.objects for select to anon,authenticated using(bucket_id='agri-files' and agri.may_read(name));
create policy agri_create on storage.objects for insert to authenticated with check(bucket_id='agri-files' and (storage.foldername(name))[1]=(select auth.uid())::text);
