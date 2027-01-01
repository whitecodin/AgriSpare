set search_path=agri;
insert into profiles(id,name,role,requested,approved)
select ('10000000-0000-4000-8000-00000000000'||n)::uuid,person,job,null,true from (values(1,'Anil • Demo','farmer'),(2,'Pilot A','dealer'),(3,'Pilot B','dealer'),(4,'Ravi • Demo','technician'),(5,'Pilot admin','admin'),(6,'Supply C','distributor'))v(n,person,job);
insert into addresses select id,case when role='dealer' and right(id::text,1)='2' then 'Hiran Magri' else 'Fatehpura' end,'Udaipur','Rajasthan','313001',24.56+0.009*right(id::text,1)::int,73.67+0.012*right(id::text,1)::int from profiles;
insert into dealers(owner,shop,hours,brands,categories) select id,case right(id::text,1) when '2' then 'Demo • Mewar Irrigation' when '3' then 'Demo • Aravali Farm Supply' else 'Demo • Lake City Wholesale' end,'9 AM – 6 PM','Field A, Field B','Irrigation' from profiles where role in ('dealer','distributor');
insert into technician_profiles(owner,expertise,radius,fee,hours) select id,'Filters, drip lines & pumps',30,350,'10 AM – 5 PM' from profiles where role='technician';
insert into brands values('Field A'),('Field B');
insert into equipment_models(brand,model) values('Field A','Demo D50'),('Field B','Demo D80');
insert into spare_parts(code,name,brand,category,warranty,instructions)
select 'DEMO-0'||n,part,case when n%2=0 then 'Field A' else 'Field B' end,cat,'Check terms with shop','Ask a trained installer to confirm the model and fittings.' from (values (0,'Y-type screen filter','Filters'),(1,'Impact sprinkler','Sprinklers'),(2,'Monoblock water pump','Pumps'),(3,'Inline ball valve','Valves'),(4,'Compression coupling','Connectors'),(5,'Venturi injector','Fertigation'),(6,'Drip lateral pipe','Drip pipes'),(7,'Disc filter cartridge','Filters'),(8,'Brass sprinkler head','Sprinklers'))v(n,part,cat);
insert into part_images select id,'/part'||right(code,1)||'.webp' from spare_parts;
insert into technical_specifications select id,'Specification',(array['50 mm · 120 mesh · PVC','20 mm · Polymer','1 HP · Cast iron','32 mm · PVC','25 mm · HDPE','25 mm · Polymer','16 mm · PE','130 micron · Polymer','15 mm · Brass'])[right(code,1)::int+1] from spare_parts;
insert into inventory(dealer,part,price,qty) select owner,id,(array[820,250,5600,175,85,410,1450,680,320])[right(code,1)::int+1]+case when right(owner::text,1)='2' then 0 else 20 end,4+right(code,1)::int from spare_parts cross join dealers where right(owner::text,1)<>'6';
insert into compatibility_records(part,equipment,source,approved) select s.id,m.id,case when m.brand='Field A' then 'Manufacturer' else 'Technician' end,true from spare_parts s cross join equipment_models m where s.code in('DEMO-00','DEMO-07');
insert into compatibility_evidence select id,'Illustration only. No real equipment fit claim.' from compatibility_records;
reset search_path;
