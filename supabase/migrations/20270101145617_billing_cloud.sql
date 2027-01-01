create function public.agri_payment(event text, payload jsonb) returns void language plpgsql security definer set search_path=agri,pg_temp as $$
declare p payments;
begin
if event='created' then
 insert into payments(id,owner,amount,plan) values(payload->>'id',(payload->>'owner')::uuid,(payload->>'amount')::int,payload->>'plan');
else
 insert into webhook_events(id) values(event) on conflict do nothing;
 if not found then return;end if;
 select * into strict p from payments where id=payload->>'order_id' for update;
 if p.status='captured' then return; end if;
 if payload->>'currency' is distinct from 'INR' or (payload->>'amount')::int is distinct from p.amount or payload->>'status' is distinct from 'captured' then raise exception 'Payment mismatch';end if;
 update payments set status='captured',payment_ref=payload->>'id' where id=p.id;
 insert into subscriptions values(p.owner,p.plan,now()+interval '1 month') on conflict(owner) do update set plan=excluded.plan,expires=greatest(subscriptions.expires,now())+interval '1 month';
end if;
end$$;
revoke all on function public.agri_payment(text,jsonb) from public,anon,authenticated;
grant execute on function public.agri_payment(text,jsonb) to service_role;
