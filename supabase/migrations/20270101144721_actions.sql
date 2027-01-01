create or replace function agri.run(u uuid, op text, j jsonb) returns jsonb
language plpgsql set search_path=agri,pg_temp as $$
declare
 me profiles; shop boolean; boss boolean; tech boolean; rid uuid; item uuid; stock inventory; r reservations; ri reservation_items; s service_requests; v jsonb;
 st text:=j->>'status'; n int; t timestamptz; dest uuid; job text:=j->>'role'; proof text:=j->>'document'; ph text:=j->>'photo';
begin
 if u is null or length(j::text)>100000 then raise exception 'Sign in or reduce request size';end if;
 select * into me from profiles where id=u;
 if me.blocked then raise exception 'Account suspended';end if;
 if op='onboard' and me.id is null then
 insert into profiles(id,name,requested,lang,approved) values(u,trim(j->>'name'),coalesce(job,'farmer'),j->>'lang',job='farmer') returning * into me;
 end if;
 if me.id is null then raise exception 'Complete your profile';end if;
 shop:=me.role in('dealer','distributor') and me.approved;
 boss:=me.role='admin';tech:=me.role='technician' and me.approved;
 rid:=nullif(j->>'id','')::uuid;
 if op='dashboard' then return agri.dashboard(u);end if;
 insert into limits values(u,date_trunc('minute',now()),1) on conflict(actor,bucket) do update set n=limits.n+1 returning limits.n into n;
 if n>80 then raise exception 'Try again in a minute';end if;
 if (proof is not null and proof not like u::text||'/%') or (ph is not null and ph not like u::text||'/%') then raise exception 'Invalid attachment'; end if;
 if op='onboard' or op='profile' then
 if job is distinct from me.requested and me.requested is not null then raise exception 'Role change denied';end if;
 if nullif(j->>'pin','') is null or nullif(j->>'district','') is null then raise exception 'Location required';end if;
 update profiles set name=trim(j->>'name'),lang=j->>'lang' where id=u;
 insert into addresses values(u,j->>'village',j->>'district',j->>'state',j->>'pin',nullif(j->>'lat','')::float,nullif(j->>'lng','')::float)
 on conflict(owner) do update set village=excluded.village,district=excluded.district,state=excluded.state,pin=excluded.pin,lat=excluded.lat,lng=excluded.lng;
 if job in('dealer','distributor') and me.requested=job then
 insert into dealers values(u,j->>'shop',j->>'phone',j->>'hours',j->>'brands',j->>'categories',proof)
 on conflict(owner) do update set shop=excluded.shop,phone=excluded.phone,hours=excluded.hours,brands=excluded.brands,categories=excluded.categories,document=coalesce(excluded.document,dealers.document);
 if job='distributor' then insert into distributor_profiles values(u,j->>'district') on conflict(owner) do update set region=excluded.region;end if;
 elsif job='technician' and me.requested=job then
 insert into technician_profiles values(u,j->>'expertise',(j->>'radius')::int,(j->>'fee')::int,j->>'hours',j->>'phone',proof)
 on conflict(owner) do update set expertise=excluded.expertise,radius=excluded.radius,fee=excluded.fee,hours=excluded.hours,phone=excluded.phone,document=coalesce(excluded.document,technician_profiles.document);
 end if;
 elsif op='approve' and boss then update profiles set role=requested,approved=true where id=rid and requested in ('technician','dealer','distributor') and id<>u;
 elsif op='block' and boss then update profiles set blocked=not blocked where id=rid and role<>'admin';
 elsif op='save' then delete from favourites where owner=u and part=rid;if not found then insert into favourites values(u,rid);end if;
 elsif op='equipment' then insert into farmer_equipment(owner,brand,model,serial,purchased,warranty,invoice,photo,installed,reminder) values(u,j->>'brand',j->>'model',j->>'serial',nullif(j->>'purchased','')::date,nullif(j->>'warranty','')::date,proof,ph,j->>'installed',nullif(j->>'reminder','')::date);
 elsif op='inventory' and shop then
 if jsonb_array_length(j->'rows')>1 and me.role<>'distributor' and not exists(select from subscriptions where owner=u and plan in('Professional','Distributor') and expires>now()) then raise exception 'Bulk import requires Professional';end if;
 for v in select * from jsonb_array_elements(j->'rows') loop
 insert into brands values(v->>'brand') on conflict do nothing;
 insert into spare_parts(code,name,category,brand,warranty,instructions,author) values(upper(trim(v->>'code')),v->>'name',v->>'category',v->>'brand',v->>'warranty',v->>'instructions',u) on conflict(code) do nothing returning id into item;
 if found then
 insert into technical_specifications values(item,'Specification',v->>'spec');
 if ph is not null then insert into part_images values(item,ph);end if;
 else select id into item from spare_parts where code=upper(trim(v->>'code')) and brand=v->>'brand' and name=v->>'name';if item is null then raise exception 'Code already used for a different part';end if;
 end if;
 insert into inventory(dealer,part,price,qty) values(u,item,(v->>'price')::int,(v->>'qty')::int) on conflict(dealer,part) do update set price=excluded.price,qty=excluded.qty,active=true,checked_at=now();
 end loop;
 elsif op='remove' and shop then update inventory set active=false where dealer=u and id=rid and held=0;if not found then raise exception 'Release holds first';end if;
 elsif op in('reserve','check') then
 perform expire_orders();
 select i.* into stock from inventory i join profiles p on p.id=i.dealer where i.id=rid and i.active and p.approved and not p.blocked and i.dealer<>u for update of i;
 if not found then raise exception 'Shop unavailable or own listing';end if;
 if op='check' then insert into stock_requests(buyer,stock) values(u,rid);
 else
 t:=(j->>'pickup')::timestamptz;n:=(j->>'qty')::int;
 if t<=now() or t>now()+interval '7 days' then raise exception 'Choose pickup within seven days';end if;
 if n>stock.qty-stock.held then raise exception 'Insufficient stock';end if;
 insert into reservations(buyer,seller,pickup,expires) values(u,stock.dealer,t,least(t+interval '1 hour',now()+interval '24 hours')) returning id into item;
 insert into reservation_items values(item,rid,n,stock.price);
 end if;
 elsif op='answer' and shop and st in ('available','unavailable') then
 update stock_requests x set status=st from inventory i where x.stock=i.id and i.dealer=u and x.id=rid and x.status='pending' and (st='unavailable' or (i.active and i.qty>i.held)) returning i.id,x.buyer into item,dest;
 if not found then raise exception 'Check available quantity';end if;
 if st='available' then update inventory set checked_at=now() where id=item;else update inventory set qty=held where id=item;end if;
 insert into notifications(owner,message) values(dest,'Stock check · '||st);
 elsif op='transition' then
 select * into r from reservations where id=rid and u in(buyer,seller) for update;
 if not found or r.expires<=now() then raise exception 'Invalid or expired pickup';end if;
 select * into strict ri from reservation_items where booking=rid;
 if shop and u=r.seller and r.status='pending' and st='confirmed' then
 update inventory set held=held+ri.qty,checked_at=now() where id=ri.stock and active and qty-held>=ri.qty;
 if not found then raise exception 'Insufficient stock';end if;
 update reservations set expires=pickup+interval '1 hour' where id=rid;
 elsif u=r.buyer and st='cancelled' and r.status in('pending','confirmed','ready') then
 if r.status<>'pending' then update inventory set held=held-ri.qty where id=ri.stock;end if;
 elsif shop and u=r.seller and st='collected' and r.status='ready' then update inventory set qty=qty-ri.qty,held=held-ri.qty where id=ri.stock;
 elsif shop and u=r.seller and ((st='ready' and r.status='confirmed') or (st='rejected' and r.status='pending')) then null;
 else raise exception 'Transition denied';end if;
 update reservations set status=st where id=rid;
 elsif op='review' and exists(select from reservations where buyer=u and id=rid and status='collected') then
 insert into reviews values(rid,(j->>'rating')::int,j->>'body',true);
 insert into repair_history(owner,booking,outcome) values(u,rid,j->>'outcome');
 elsif op='source' and shop then insert into dealer_sourcing_requests(owner,description,qty,anonymous,target) values(u,j->>'description',(j->>'qty')::int,coalesce((j->>'anonymous')::bool,false),nullif(j->>'target','')::uuid);
 elsif op='quote' and shop then
 perform from dealer_sourcing_requests where id=rid and status='open' and owner<>u and (target is null or target=u) for update;
 if not found then raise exception 'Request unavailable'; end if;
 insert into quotations(request,seller,price) values(rid,u,(j->>'price')::int);
 elsif op='accept' and shop then
 update dealer_sourcing_requests d set status='ordered' from quotations q where q.id=rid and q.request=d.id and d.owner=u and d.status='open' returning d.id into item;
 if not found then raise exception 'Request closed';end if;
 update quotations set status=case when id=rid then 'accepted' else 'declined' end where request=item;
 elsif op='service' or op='identify' then
 if not exists(select from profiles where id=rid and approved and role='technician' and not blocked) then raise exception 'Technician unavailable';end if;
 if op='identify' then insert into identification_requests(owner,technician,description,photo) values(u,rid,j->>'description',ph);
 else
 t:=(j->>'scheduled')::timestamptz;if t<=now() then raise exception 'Choose a future time';end if;
 dest:=nullif(j->>'equipment','')::uuid;
 if dest is not null and not exists(select from farmer_equipment where owner=u and id=dest) then raise exception 'Unknown equipment';end if;
 insert into service_requests(owner,tech,description,photo,equipment) values(u,rid,j->>'description',ph,dest) returning id into item;
 insert into appointments values(item,t);end if;
 elsif op='respond' and tech and exists(select from identification_requests where id=rid and technician=u) then insert into identification_results values(rid,nullif(j->>'part','')::uuid,j->>'notes');
 elsif op='repair' then
 select * into s from service_requests where id=rid and u in(owner,tech) for update;
 if not found then raise exception 'Invalid repair';end if;
 if tech and s.tech=u and s.status='requested' and st='quoted' then update service_requests set price=(j->>'price')::int where id=rid;
 elsif u=s.owner and s.status='quoted' and st='scheduled' then null;
 elsif tech and u=s.tech and s.status='scheduled' and st='serviced' then null;
 elsif u=s.owner and s.status='serviced' and st='completed' then insert into repair_history(owner,service,outcome) values(u,rid,'Repaired');
 else raise exception 'Invalid step';end if;
 update service_requests set status=st where id=rid;
 elsif op='fit' and (tech or boss) then
 insert into brands values(j->>'brand') on conflict do nothing;
 insert into equipment_models(brand,model) values(j->>'brand',j->>'model') on conflict(brand,model) do update set model=excluded.model returning id into item;
 insert into compatibility_records(part,equipment,source,reviewer) values(rid,item,case when boss then 'Manufacturer' else 'Technician' end,u) returning id into dest;
 insert into compatibility_evidence values(dest,j->>'proof');
 elsif op='verify' and boss then update compatibility_records set approved=not approved where id=rid;
 elsif op='report' then insert into complaints(owner,description) values(u,j->>'description');
 elsif op='resolve' and boss then update complaints set status='resolved' where id=rid;
 elsif op='moderate' and boss then update reviews set visible=not visible where booking=rid;
 elsif op='pricing' and boss then update settings set value=(j->>'price')::int where name=j->>'plan';
 elsif op='delete' and not boss then
 if exists(select from reservations where u in(buyer,seller) and status in ('pending','confirmed','ready')) then raise exception 'Finish active bookings first';end if;
 delete from addresses where owner=u;delete from favourites where owner=u;
 update farmer_equipment set serial=null,invoice=null,photo=null where owner=u;
 update dealers set shop='Closed',phone=null,document=null where owner=u;
 update technician_profiles set phone=null,document=null where owner=u;
 update profiles set name='Deleted',blocked=true where id=u;
 else raise exception 'Permission denied';end if;
 insert into audit_logs(actor,action,target) values(u,op,rid::text);
 return jsonb_build_object('ok',true,'id',item);
end$$;
revoke all on function agri.run(uuid,text,jsonb) from public;
