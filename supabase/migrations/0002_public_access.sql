-- Phase 1b: let the public mini-site and booking form work with the
-- publishable key only (no secret key on the server).

-- Mini-site visitors may read agent profiles and published listings.
create policy "public read agents" on public.agents
  for select to anon, authenticated using (true);
create policy "public read listings" on public.listings
  for select to anon, authenticated using (is_published);

-- Agents may queue and update follow-ups for their own leads.
create policy "own jobs insert" on public.followup_jobs
  for insert to authenticated with check (agent_id = public.my_agent_id());
create policy "own jobs update" on public.followup_jobs
  for update to authenticated using (agent_id = public.my_agent_id());

-- Booking form: one function does the whole save, so visitors never get
-- direct write access to leads or bookings.
create or replace function public.submit_booking(
  p_slug text, p_name text, p_phone text, p_email text, p_unit text,
  p_date date, p_time text, p_message text, p_consent boolean
) returns json
language plpgsql security definer set search_path = public as $$
declare
  a public.agents%rowtype;
  l_id uuid; v_lead uuid; step0 text;
  proj text;
begin
  if coalesce(trim(p_name), '') = '' or p_phone !~ '^639[0-9]{9}$' or p_date is null
     or length(p_name) > 80 or length(coalesce(p_message, '')) > 1000 then
    raise exception 'invalid booking';
  end if;

  select * into a from public.agents where slug = p_slug;
  if not found then raise exception 'agent not found'; end if;

  select id, project into l_id, proj from public.listings
   where agent_id = a.id and is_published order by sort limit 1;

  insert into public.leads (agent_id, listing_id, name, phone, email, source, tag, sms_opt_in, last_contact_at)
  values (a.id, l_id, trim(p_name), p_phone, nullif(trim(p_email), ''), 'website', 'Tripping', p_consent, now())
  on conflict (agent_id, phone) do update
     set name = excluded.name, tag = 'Tripping', listing_id = excluded.listing_id,
         sms_opt_in = leads.sms_opt_in or excluded.sms_opt_in, last_contact_at = now()
  returning id into v_lead;

  insert into public.bookings (agent_id, lead_id, listing_id, unit_type, preferred_date, preferred_time, message)
  values (a.id, v_lead, l_id, left(p_unit, 40), p_date, left(p_time, 40), nullif(p_message, ''));

  insert into public.messages (agent_id, lead_id, direction, channel, body)
  values (a.id, v_lead, 'in', 'website',
          format('Tripping request: %s on %s, %s.%s', coalesce(p_unit, 'unit'), p_date, p_time,
                 case when coalesce(p_message, '') <> '' then ' Message: ' || p_message else '' end));

  if p_consent then
    insert into public.followup_jobs (agent_id, lead_id, step_id, due_at)
    select a.id, v_lead, s.id, now() + make_interval(days => s.day_offset)
      from public.followup_steps s
     where s.agent_id = a.id and s.active and s.day_offset > 0
    on conflict (lead_id, step_id) do nothing;
    select body into step0 from public.followup_steps
     where agent_id = a.id and day_offset = 0 and active;
  end if;

  return json_build_object(
    'agent_name', a.full_name, 'agent_phone', a.phone, 'agent_sms', a.sms_number,
    'project', proj, 'step0', step0);
end $$;

revoke all on function public.submit_booking from public;
grant execute on function public.submit_booking to anon, authenticated;
