-- Fase 3: meldingen als pushbericht op de telefoon (Web Push, via de browser of de app op het beginscherm). Elk apparaat dat zich aanmeldt krijgt een abonnement; de Next-app verstuurt de
-- berichten met een service-role-sleutel. Een gebruiker beheert alleen zijn eigen abonnementen, en alleen directie, kantoor en verkoop kunnen zich aanmelden.

create table public.push_abonnementen (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenants (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  endpoint   text not null check (endpoint ~ '^https://(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com|web\.push\.apple\.com|[a-z0-9.-]+\.push\.apple\.com)/' and length(endpoint) <= 1000),
  p256dh     text not null check (length(p256dh) between 10 and 200),
  auth       text not null check (length(auth) between 10 and 100),
  apparaat   text check (apparaat is null or length(apparaat) <= 200),
  aangemaakt timestamptz not null default now(),
  unique (tenant_id, endpoint)
);
create index push_abonnementen_gebruiker_idx on public.push_abonnementen (user_id);
create index push_abonnementen_tenant_idx on public.push_abonnementen (tenant_id);

alter table public.push_abonnementen enable row level security;
create policy push_abonnementen_lezen on public.push_abonnementen for select to authenticated
  using (user_id = auth.uid() and exists (select 1 from public.tenant_leden m where m.tenant_id = push_abonnementen.tenant_id and m.user_id = auth.uid()));
-- Schrijven kan alleen via de functies hieronder; de pushdienst moet een bekende zijn (tegen het laten aanroepen van willekeurige adressen door de server).
revoke all on public.push_abonnementen from authenticated, anon;
grant select on public.push_abonnementen to authenticated;

alter table public.meldingen add column push_verstuurd_op timestamptz;

-- Meldt dit apparaat aan voor pushberichten van de ingelogde gebruiker, bij elk bedrijf waar die directie, kantoor of verkoop is. Een bestaand abonnement van dit apparaat bij hetzelfde
-- bedrijf gaat over naar de ingelogde gebruiker (gedeeld apparaat); een abonnement bij een ander bedrijf wordt nooit geraakt.
create function public.push_abonnement_opslaan(p_endpoint text, p_p256dh text, p_auth text, p_apparaat text) returns jsonb
  language plpgsql security definer set search_path = ''
  as $$
declare
  v_tenant uuid;
  v_aantal integer := 0;
begin
  if auth.uid() is null then return jsonb_build_object('ok', false, 'fout', 'geen_toegang'); end if;
  if p_endpoint is null or p_endpoint !~ '^https://(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com|web\.push\.apple\.com|[a-z0-9.-]+\.push\.apple\.com)/' or length(p_endpoint) > 1000 or length(coalesce(p_p256dh, '')) not between 10 and 200 or length(coalesce(p_auth, '')) not between 10 and 100 then
    return jsonb_build_object('ok', false, 'fout', 'ongeldig');
  end if;
  for v_tenant in select tl.tenant_id from public.tenant_leden tl where tl.user_id = auth.uid() and tl.rol in ('directie', 'kantoor', 'verkoop') loop
    insert into public.push_abonnementen (tenant_id, user_id, endpoint, p256dh, auth, apparaat)
      values (v_tenant, auth.uid(), p_endpoint, p_p256dh, p_auth, left(nullif(btrim(coalesce(p_apparaat, '')), ''), 200))
      on conflict (tenant_id, endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, apparaat = excluded.apparaat;
    v_aantal := v_aantal + 1;
  end loop;
  if v_aantal = 0 then return jsonb_build_object('ok', false, 'fout', 'geen_toegang'); end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.push_abonnement_opslaan(text, text, text, text) from public, anon;
grant execute on function public.push_abonnement_opslaan(text, text, text, text) to authenticated;

-- Meldt dit apparaat af (alleen een eigen abonnement).
create function public.push_abonnement_verwijderen(p_endpoint text) returns void
  language sql security definer set search_path = ''
  as $$
  delete from public.push_abonnementen where endpoint = p_endpoint and user_id = auth.uid();
$$;
revoke all on function public.push_abonnement_verwijderen(text) from public, anon;
grant execute on function public.push_abonnement_verwijderen(text) to authenticated;

-- Zet de pushberichten van één offerte (via de publieke link) klaar en markeert de meldingen als verwerkt, zodat een tweede aanroep niets meer oplevert. Bewust één poging.
create function public.melding_push_klaarzetten(p_token text, p_soort text) returns jsonb
  language plpgsql security definer set search_path = ''
  as $$
declare
  v_offerte public.offertes;
  v_tekst text;
  v_project uuid;
  v_gebruikers uuid[];
begin
  if p_soort is null or p_soort not in ('offerte_geopend', 'offerte_akkoord') or p_token is null then return jsonb_build_object('abonnementen', '[]'::jsonb); end if;
  select * into v_offerte from public.offertes where publiek_token = p_token and status in ('verstuurd', 'akkoord') and (p_soort = 'offerte_geopend' or status = 'akkoord');
  if not found then return jsonb_build_object('abonnementen', '[]'::jsonb); end if;

  with verwerkt as (
    update public.meldingen m set push_verstuurd_op = now()
      where m.offerte_id = v_offerte.id and m.tenant_id = v_offerte.tenant_id and m.soort = p_soort and m.push_verstuurd_op is null
      returning m.user_id, m.tekst, m.project_id
  )
  select max(v.tekst), max(v.project_id::text)::uuid, coalesce(array_agg(distinct v.user_id), '{}'::uuid[])
    into v_tekst, v_project, v_gebruikers
    from verwerkt v
    where exists (select 1 from public.tenant_leden tl where tl.tenant_id = v_offerte.tenant_id and tl.user_id = v.user_id and tl.rol in ('directie', 'kantoor', 'verkoop'));

  return jsonb_build_object('project_id', v_project, 'tekst', v_tekst, 'abonnementen', coalesce((
    select jsonb_agg(jsonb_build_object('id', a.id, 'endpoint', a.endpoint, 'p256dh', a.p256dh, 'auth', a.auth))
      from public.push_abonnementen a where a.tenant_id = v_offerte.tenant_id and a.user_id = any (v_gebruikers)
  ), '[]'::jsonb));
end $$;
revoke all on function public.melding_push_klaarzetten(text, text) from public, anon, authenticated;
grant execute on function public.melding_push_klaarzetten(text, text) to service_role;

-- Ruimt abonnementen op die de pushdienst niet meer kent (apparaat afgemeld of app verwijderd).
create function public.push_abonnementen_opruimen(p_ids uuid[]) returns void
  language sql security definer set search_path = ''
  as $$
  delete from public.push_abonnementen where id = any (coalesce(p_ids, '{}'::uuid[]));
$$;
revoke all on function public.push_abonnementen_opruimen(uuid[]) from public, anon, authenticated;
grant execute on function public.push_abonnementen_opruimen(uuid[]) to service_role;
