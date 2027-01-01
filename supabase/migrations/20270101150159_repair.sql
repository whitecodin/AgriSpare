-- Qualify the service column independently of the technician-role boolean.
do $migration$
declare definition text;
begin
 definition:=pg_get_functiondef('agri.run(uuid,text,jsonb)'::regprocedure);
 execute replace(definition,'from service_requests where id=rid and u in(owner,tech)','from service_requests sr where sr.id=rid and u in(sr.owner,sr.tech)');
end
$migration$;
