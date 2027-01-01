create schema agri;
revoke all on schema agri from public;
set search_path=agri,public;
create table profiles(id uuid primary key, name text not null check(length(name) between 2 and 100), role text not null default 'farmer' check(role in ('dealer','technician','distributor','admin','farmer')), requested text check(requested in('farmer','dealer','technician','distributor')), approved boolean default false, blocked boolean default false, lang text default 'en', created_at timestamptz default now());
create view user_roles as select id,role from profiles;
create table addresses(owner uuid primary key references profiles, village text, district text, state text, pin text check(pin ~ '^[1-9][0-9]{5}$'), lat float check(lat between -90 and 90),lng float check(lng between -180 and 180));
create table dealers(owner uuid primary key references profiles, shop text not null,phone text, hours text, brands text, categories text, document text);
create table distributor_profiles(owner uuid primary key references dealers,region text);
create table technician_profiles(owner uuid primary key references profiles, expertise text, radius int check(radius>0),fee int check(fee>=0),hours text, phone text, document text);
create table equipment_categories(name text primary key);
insert into equipment_categories values ('Filters'),('Sprinklers'),('Pumps'),('Valves'),('Connectors'),('Fertigation'),('Drip pipes');
create table brands(name text primary key);
create table equipment_models(id uuid primary key default gen_random_uuid(),brand text references brands, model text,unique(brand,model));
create table farmer_equipment(id uuid primary key default gen_random_uuid(),owner uuid references profiles,brand text,model text,serial text,purchased date,warranty date,invoice text,photo text,installed text,reminder date,created_at timestamptz default now());
create table spare_parts(id uuid primary key default gen_random_uuid(),code text unique not null check(length(code) between 2 and 60),name text not null check(length(name) between 2 and 150),category text references equipment_categories not null,brand text references brands not null,warranty text,instructions text,author uuid references profiles,created_at timestamptz default now());
create table part_images(part uuid references spare_parts,src text, primary key(part,src));
create table technical_specifications(part uuid references spare_parts,spec text, value text, primary key(part,spec));
create table compatibility_records(id uuid primary key default gen_random_uuid(),part uuid references spare_parts, equipment uuid references equipment_models, source text check(source in ('Manufacturer','Technician')),reviewer uuid references profiles,approved boolean default false,unique(part,equipment));
create table compatibility_evidence(record uuid references compatibility_records,proof text not null check(length(proof)>3),primary key(record,proof));
create table inventory(id uuid primary key default gen_random_uuid(),dealer uuid references dealers,part uuid references spare_parts,price int not null check(price>0),qty int not null check(qty>=0),held int not null default 0 check(held>=0 and held<=qty),active boolean default true, checked_at timestamptz default now(),unique(dealer,part));
create index inventory_part on inventory(part);
create table inventory_movements(id bigint generated always as identity primary key, stock uuid references inventory, quantity_change int,held_change int,created_at timestamptz default now());
create table reservations(id uuid primary key default gen_random_uuid(),buyer uuid references profiles, seller uuid references dealers,status text default 'pending' check(status in ('pending','confirmed','ready','collected','cancelled','rejected','expired')), pickup timestamptz not null,expires timestamptz not null,created_at timestamptz default now());
create index reservation_deadline on reservations(expires) where status in ('pending','confirmed','ready');
create index orders_buyer on reservations(buyer);
create index orders_seller on reservations(seller);
create table reservation_items(booking uuid references reservations,stock uuid references inventory,qty int check(qty between 1 and 10000) not null,price int not null, primary key(booking,stock));
create table stock_requests(id uuid primary key default gen_random_uuid(),buyer uuid references profiles,stock uuid references inventory,status text default 'pending',created_at timestamptz default now());
create table identification_requests(id uuid primary key default gen_random_uuid(),owner uuid references profiles, technician uuid references technician_profiles,description text,photo text,created_at timestamptz default now());
create table identification_results(request uuid primary key references identification_requests,part uuid references spare_parts,notes text);
create table favourites(owner uuid references profiles,part uuid references spare_parts, primary key(owner,part));
create table dealer_sourcing_requests(id uuid primary key default gen_random_uuid(),owner uuid references dealers,description text not null,qty int not null check(qty>0),anonymous boolean default false,target uuid references dealers,status text default 'open',created_at timestamptz default now());
create table quotations(id uuid primary key default gen_random_uuid(),request uuid references dealer_sourcing_requests,seller uuid references dealers,price int not null check(price>0),status text default 'offered',unique(request,seller));
create table service_requests(id uuid primary key default gen_random_uuid(),owner uuid references profiles,tech uuid references technician_profiles,description text not null,photo text,equipment uuid references farmer_equipment,price int check(price>=0),status text default 'requested',created_at timestamptz default now());
create table appointments(request uuid primary key references service_requests,scheduled timestamptz not null);
create table repair_history(id uuid primary key default gen_random_uuid(),owner uuid references profiles,booking uuid unique references reservations,service uuid unique references service_requests,outcome text,created_at timestamptz default now());
create table reviews(booking uuid primary key references reservations,rating int check(rating between 1 and 5) not null,body text,visible boolean default true);
create table notifications(id uuid primary key default gen_random_uuid(),owner uuid references profiles,message text,created_at timestamptz default now());
create index user_notice on notifications(owner,created_at);
create table subscriptions(owner uuid primary key references profiles,plan text,expires timestamptz);
create table payments(id text primary key,owner uuid references profiles,amount int,plan text,status text default 'created',payment_ref text unique,created_at timestamptz default now());
create table webhook_events(id text primary key,created_at timestamptz default now());
create table complaints(id uuid primary key default gen_random_uuid(),owner uuid references profiles,description text,status text default 'open',created_at timestamptz default now());
create table audit_logs(id bigint generated always as identity primary key,actor uuid,action text,target text,created_at timestamptz default now());
create table limits(actor uuid, bucket timestamptz, n int, primary key(actor,bucket));
create table settings(name text primary key,value int check(value>0));
insert into settings values ('Basic',499),('Professional',999),('Distributor',2499);
create function log_inventory() returns trigger language plpgsql set search_path=agri as $$
begin insert into inventory_movements(stock,quantity_change,held_change) values(new.id,new.qty-coalesce(old.qty,0),new.held-coalesce(old.held,0));return new;end$$;
create trigger stock_audit after insert or update of qty,held on inventory for each row execute function log_inventory();
create function notify_order() returns trigger language plpgsql set search_path=agri as $$
begin insert into notifications(owner,message) select u,'Pickup '||left(new.id::text,8)||' · '||new.status from unnest(array[new.buyer,new.seller]) u;return new;end$$;
create trigger booking_alert after insert or update of status on reservations for each row execute function notify_order();
create function expire_orders() returns void language plpgsql set search_path=agri as $$
declare r reservations;
begin
 for r in select * from reservations where expires<=now() and status in('pending','ready','confirmed') order by id for update skip locked loop
 if r.status<>'pending' then update inventory i set held=held-x.qty from reservation_items x where x.booking=r.id and i.id=x.stock; end if;
 update reservations set status='expired' where id=r.id;
 end loop;
end$$;
create function distance_km(a float,b float,c float,d float) returns float language sql immutable strict set search_path=agri as $$
 select 6371*acos(least(1,greatest(-1,sin(radians(a))*sin(radians(c))+cos(radians(a))*cos(radians(c))*cos(radians(b-d)))))$$;
do $$ declare tab text;begin
 for tab in select tablename from pg_tables where schemaname='agri' loop execute format('alter table agri.%I enable row level security',tab);end loop;end$$;
revoke all on all functions in schema agri from public;
reset search_path;
