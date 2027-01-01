create or replace function agri.dashboard(u uuid) returns jsonb language plpgsql set search_path=agri as $$
declare m profiles; boss boolean; business boolean;
begin
 select * into m from profiles where id=u and not blocked;
 if not found then raise exception 'Profile unavailable';end if;
 boss:=m.role='admin'; business:=m.role in ('dealer','distributor');
 return jsonb_build_object(
 'me',to_jsonb(m)||(select coalesce((select to_jsonb(a) from addresses a where a.owner=u),'{}'))||coalesce((select to_jsonb(d) from dealers d where owner=u),'{}')||coalesce((select to_jsonb(t) from technician_profiles t where owner=u),'{}'),
 'saved',(select jsonb_agg(part) from favourites where owner=u),
 'equipment',(select jsonb_agg(e) from farmer_equipment e where owner=u),
 'notifications',(select jsonb_agg(x) from (select * from notifications where owner=u order by created_at desc limit 30)x),
 'orders',(select jsonb_agg(to_jsonb(r)||to_jsonb(x)||jsonb_build_object('part',p.name,'shop',d.shop,'reviewed',w.booking is not null) order by r.created_at desc) from reservations r join reservation_items x on x.booking=r.id join inventory i on i.id=x.stock join dealers d on d.owner=i.dealer join spare_parts p on p.id=i.part left join reviews w on w.booking=r.id where u in (r.buyer,r.seller) or boss),
 'requests',(select jsonb_agg(to_jsonb(x)||jsonb_build_object('name',p.name,'dealer',i.dealer)) from stock_requests x join inventory i on x.stock=i.id join spare_parts p on i.part=p.id where u in(x.buyer,i.dealer)),
 'jobs',(select jsonb_agg(to_jsonb(s)||to_jsonb(a)) from service_requests s join appointments a on a.request=s.id where u in (s.owner,s.tech)),
 'scans',(select jsonb_agg(to_jsonb(i)||coalesce(to_jsonb(x),'{}')) from identification_requests i left join identification_results x on x.request=i.id where u in(i.owner,i.technician) or boss),
 'repairs',(select jsonb_agg(h) from repair_history h where owner=u),
 'sources',(select jsonb_agg((to_jsonb(d)-'owner')||jsonb_build_object('mine',d.owner=u,'shop',case when not d.anonymous or d.owner=u or exists(select from quotations where request=d.id and seller=u and status='accepted') then b.shop end,'quotes',(select jsonb_agg(q) from quotations q where q.request=d.id and (q.seller=u or d.owner=u)))) from dealer_sourcing_requests d join dealers b on b.owner=d.owner where business and (d.owner=u or d.target=u or d.target is null)),
 'plan',(select plan from subscriptions where owner=u and expires>now()),'payments',(select jsonb_agg(p) from payments p where owner=u or boss),
 'people',(select jsonb_agg(to_jsonb(p)||jsonb_build_object('document',coalesce(d.document,t.document))) from profiles p left join dealers d on d.owner=p.id left join technician_profiles t on t.owner=p.id where boss),
 'fitQueue',(select jsonb_agg(to_jsonb(c)||jsonb_build_object('model',e.brand||' '||e.model,'name',p.name,'proof',v.proof)) from compatibility_records c join equipment_models e on c.equipment=e.id join spare_parts p on p.id=c.part join compatibility_evidence v on v.record=c.id where boss),
 'complaints',(select jsonb_agg(c) from complaints c where boss or owner=u),
 'reviews',(select jsonb_agg(w) from reviews w where boss),
 'audit',(select jsonb_agg(x) from (select * from audit_logs where boss order by id desc limit 50)x));
end$$;
create or replace function agri.catalog(a float,b float) returns jsonb language sql set search_path=agri as $$
 select jsonb_build_object(
 'plans',(select jsonb_object_agg(name,value) from settings),
 'parts',(select jsonb_agg((to_jsonb(p)-'author')||jsonb_build_object('photo',(select src from part_images where part=p.id limit 1),'spec',(select value from technical_specifications where part=p.id limit 1),'fits',(select jsonb_agg(jsonb_build_object('model',e.brand||' '||e.model,'source',c.source,'proof',v.proof)) from compatibility_records c join equipment_models e on c.equipment=e.id join compatibility_evidence v on v.record=c.id where c.approved and c.part=p.id)) order by p.code) from spare_parts p),
 'offers',(select jsonb_agg(to_jsonb(i)||jsonb_build_object('available',qty-held,'distance',distance_km(a,b,l.lat,l.lng),'reviews',(select jsonb_agg(jsonb_build_object('rating',w.rating,'body',w.body)) from reviews w join reservation_items x on w.booking=x.booking where w.visible and x.stock=i.id))) from inventory i join profiles p on p.id=i.dealer join addresses l on l.owner=i.dealer where p.approved and not p.blocked and i.active),
 'dealers',(select jsonb_agg((to_jsonb(d)-'document')||to_jsonb(l)||jsonb_build_object('distance',distance_km(a,b,l.lat,l.lng))) from dealers d join addresses l using(owner) join profiles p on p.id=d.owner where p.approved and not p.blocked and p.role in ('dealer','distributor')),
 'techs',(select jsonb_agg((to_jsonb(t)-'document')||(to_jsonb(l)-'lat'-'lng'-'village')||jsonb_build_object('name',p.name,'distance',distance_km(a,b,l.lat,l.lng))) from technician_profiles t join addresses l using(owner) join profiles p on p.id=t.owner where p.approved and not p.blocked and p.role='technician'))
$$;
revoke all on all functions in schema agri from public;
