-- Trigger function that calls the send-push edge function
create or replace function notify_order_change()
returns trigger as $$
declare
  payload jsonb;
begin
  payload = jsonb_build_object(
    'type', TG_OP,
    'record', row_to_json(NEW),
    'old_record', case when TG_OP = 'UPDATE' then row_to_json(OLD) else null end
  );

  perform net.http_post(
    url := current_setting('app.settings.supabase_url', true) || '/functions/v1/send-push',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key', true)
    ),
    body := payload
  );

  return NEW;
end;
$$ language plpgsql security definer;

create trigger trg_notify_order_push
  after insert or update of status on orders
  for each row
  execute function notify_order_change();
