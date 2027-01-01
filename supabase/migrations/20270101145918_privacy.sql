-- Keep the public snapshot independent of private inventory quantities.
create function agri.public_catalog(a float,b float) returns jsonb language sql set search_path=agri as $$
 with base as materialized (select agri.catalog(a,b) c)
 select c||jsonb_build_object('offers',(select jsonb_agg(o-'held'-'qty') from jsonb_array_elements(nullif(c->'offers','null'::jsonb)) o)) from base
$$;
create function agri.secure_action(actor uuid,op text,j jsonb) returns jsonb language plpgsql set search_path=agri,pg_temp as $$
declare role_name text; res jsonb; stock jsonb; demand jsonb; related jsonb;
begin
 select p.role into role_name from profiles p where id=actor;
 if op='dashboard' and role_name is null then return '{}'::jsonb;end if;
 if op in ('profile','onboard') and j->>'role' in ('technician','dealer','distributor') and (nullif(trim(j->>'phone'),'') is null or nullif(j->>'lat','') is null or nullif(j->>'lng','') is null) then raise exception 'Public phone and service coordinates required';end if;
 if op='inventory' and (jsonb_typeof(j->'rows') is distinct from 'array' or jsonb_array_length(j->'rows') not between 1 and 200) then raise exception 'Submit 1-200 listings';end if;
 if op='inventory' and exists(select from jsonb_array_elements(j->'rows') v where (v->>'price')::int>10000000 or (v->>'qty')::int>1000000) then raise exception 'Check inventory amounts';end if;
 if op='report' and length(trim(coalesce(j->>'description','')))<3 then raise exception 'Describe the problem'; end if;
 if op='transition' and (j->>'status') is null then raise exception 'Missing status';end if;
 if op='pricing' and (j->>'price')::int not between 1 and 100000 then raise exception 'Invalid price';end if;
 if op='inventory' and j->>'photo' is not null and (exists(select from dealers where document=j->>'photo') or exists(select from technician_profiles where document=j->>'photo') or exists(select from farmer_equipment where invoice=j->>'photo')) then raise exception 'Private file';end if;
 res:=agri.run(actor,op,j);
 if op='dashboard' and role_name in ('dealer','admin','distributor') then
 select jsonb_agg(i) into stock from inventory i where active and (i.dealer=actor or role_name='admin');
 select jsonb_agg(t) into demand from (select a.district,p.name,count(*) requests,count(*) filter(where x.status='unavailable') missed from stock_requests x join inventory i on x.stock=i.id join spare_parts p on p.id=i.part join addresses a on i.dealer=a.owner where i.dealer=actor or role_name in ('admin','distributor') group by a.district,p.name having role_name<>'distributor' or count(distinct x.buyer)>=5 order by count(*) desc limit 30)t;
 select jsonb_agg(t) into related from (select d.shop,d.phone,count(*) trades from quotations q join dealer_sourcing_requests s on q.request=s.id join dealers d on d.owner=case when s.owner=actor then q.seller else s.owner end where actor in (q.seller,s.owner) and q.status='accepted' group by d.shop,d.phone)t;
 res:=res||jsonb_build_object('inventory',stock,'demand',demand,'partners',related);
 end if;
 return res;
end$$;
revoke all on function agri.public_catalog(float,float),agri.secure_action(uuid,text,jsonb) from public;
