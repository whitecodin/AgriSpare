-- Public references are independent of registered sellers, accounts and inventory.
create table agri.directory (
 slug text primary key, name text not null, area text not null, address text not null,
 pin text check(pin ~ '^[1-9][0-9]{5}$'), phone text check(phone ~ '^\+91[0-9]{10}$'),
 categories text[] not null, products text[] not null, source text not null check(source like 'https://%'),
 contact_source text, reviewed date not null default date '2027-01-01', district text not null default 'Udaipur',
 active boolean not null default true
);
alter table agri.directory enable row level security;
revoke all on agri.directory from public,anon,authenticated;
grant select on agri.directory to anon,authenticated;
create policy directory_read on agri.directory for select to anon,authenticated using(active);
insert into agri.directory(slug,name,area,address,pin,phone,categories,products,source,contact_source) values
('gupta','Gupta Sanitation','Goverdhan Villas','83 / 83-A, Transport Nagar, Balicha','313001','+919549132101','{Filters,Drip pipes,Sprinklers,Connectors,Valves,Pumps}','{Drip laterals,Emitters,Filters,Foot valves,Sprinkler nozzles,Couplers,Pumps}','https://guptasanitation.com/service/irrigation-solutions/','https://guptasanitation.com/contact-us/'),
('lubi','Lubi Pumps','Balicha','Plots 1–2, Transport Nagar','313001','+917069006629','{Pumps}','{Submersible pumps,Water motors,Pump spare enquiries}','https://www.lubipumps.com/contact-us/domestic/udaipur/',null),
('rajagro','RajAgro Udaipur','Online catalogue','Check pickup location with the seller',null,null,'{Sprinklers}','{Automat brass sprinkler 3/4 inch}','https://rajagro.in/products/automat-brass-sprinkler-3-4',null),
('miraj','Miraj Pipes & Fittings','Feniyon Ka Guda','Opposite Gangotri, Badi–Thur Link Road, corporate office','313001','+918875000179','{Drip pipes,Sprinklers,Connectors}','{Lateral pipes,HDPE sprinkler,PVC fittings}','https://www.mirajpipes.com/contact-us.html',null),
('nirmal','Nirmal Machinery Stores','Hathi Pole','95 Ashwani Market','313001','+919460632668','{Pumps}','{Taro agricultural pumps}','https://www.taropumps.com/locations/rajasthan/udaipur/nirmalmachinerystores-0021n004',null),
('terrax','Terrax Pumps','Purohito Ki Madri','Terrax Enclave, 22–23 IT Park Road, behind FCI Godown','313001','+919772933909','{Pumps}','{Submersible pumps}','https://terraxpumps.com/submersible-pump-udaipur/',null),
('texmo','Texmo Industries Sales Office','Jogi Talab','Plot 6, By Pass Road','313001','+917094484323','{Pumps}','{Taro Pumps sales enquiries}','https://www.taropumps.com/locations/rajasthan/udaipur/texmoindustriessalesofficeudaipur-00010084',null),
('pawan','Pawan Electric Engineering Works','Gogunda','Ranakpur Road, near Gangour Hotel','313705','+919414470843','{Pumps}','{Taro Pumps}','https://www.taropumps.com/locations/rajasthan/udaipur/pawanelectricengineeringworks-0021p011',null),
('dangi','RC Dangi','Vallabhnagar','Tehsil Road, opposite HDFC Bank','313601','+919461713111','{Pumps,Drip pipes}','{Solar pumps,Drip irrigation systems}','https://rcdangi.com/contact',null);
create or replace function public.agri_catalog(a float,b float) returns jsonb language sql security invoker set search_path='' as $$
select agri.browse(a,b)||jsonb_build_object('directory',coalesce((select jsonb_agg(to_jsonb(d)-'active' order by case d.slug when 'gupta' then 1 when 'lubi' then 2 when 'miraj' then 3 else 4 end,d.name) from agri.directory d where d.active),'[]'::jsonb))
$$;
