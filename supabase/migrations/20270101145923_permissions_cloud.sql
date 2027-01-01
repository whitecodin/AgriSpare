-- Only auth.uid(), never a caller-selected ID, may enter the action gateway.
create function agri.my_action(op text,j jsonb) returns jsonb language sql security definer set search_path='' as $$select agri.secure_action(auth.uid(),op,j)$$;
create function agri.browse(a float,b float) returns jsonb language sql security definer set search_path='' as $$select agri.public_catalog(a,b)$$;
revoke all on function agri.my_action(text,jsonb),agri.browse(float,float) from public,anon,authenticated;
grant execute on function agri.my_action(text,jsonb) to authenticated;
grant execute on function agri.browse(float,float) to anon,authenticated;
create or replace function public.agri_action(op text,j jsonb) returns jsonb language sql security invoker set search_path='' as $$select agri.my_action(op,j)$$;
create or replace function public.agri_catalog(a float,b float) returns jsonb language sql security invoker set search_path='' as $$select agri.browse(a,b)$$;
-- Private tables have no direct grants. Restrict any future SELECT grant to the owner.
do $$ declare t record;
begin
for t in select table_name,column_name from information_schema.columns where table_schema='agri' and column_name='owner' and table_name<>'notifications' loop
 execute format('create policy own_records on agri.%I for select to authenticated using (owner=(select auth.uid()))',t.table_name);
end loop;
end$$;
create policy own_profile on agri.profiles for select to authenticated using(id=(select auth.uid()));
create policy participants on agri.reservations for select to authenticated using((select auth.uid()) in(buyer,seller));
create policy own_shop on agri.inventory for select to authenticated using(dealer=(select auth.uid()));
create policy own_request on agri.stock_requests for select to authenticated using(buyer=(select auth.uid()));
