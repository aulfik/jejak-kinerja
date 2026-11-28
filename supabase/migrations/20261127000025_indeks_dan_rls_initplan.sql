-- Gelombang B: indeks yang hilang pada kueri sering + pembaruan RLS lama ke (select auth.uid()) InitPlan.

-- ---------- 1. Indeks Performa (PERF-P1-5) ----------

create index if not exists realisasi_user_tahun_periode
  on public.realisasi (user_id, tahun, periode);

create index if not exists rhk_user_rencana_urutan
  on public.rhk (user_id, rencana_id, urutan);

create index if not exists logs_user_rhk_tanggal
  on public.logs (user_id, rhk_id, tanggal);

create index if not exists logs_user_tanggal_created
  on public.logs (user_id, tanggal desc, created_at desc);

create index if not exists logs_diinput_portal
  on public.logs (user_id) where diinput_portal_at is not null;

create index if not exists kredit_mutasi_user_saldo
  on public.kredit_mutasi (user_id) include (jumlah, jenis);

-- ---------- 2. RLS InitPlan (select auth.uid()) ----------

drop policy if exists "profil milik sendiri" on public.profiles;
create policy "profil dibaca sendiri" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profil diubah sendiri" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists "rencana milik sendiri" on public.rencana_skp;
create policy "rencana milik sendiri" on public.rencana_skp
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "chat milik sendiri" on public.chat_messages;
create policy "chat milik sendiri" on public.chat_messages
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "pemakaian dibaca sendiri" on public.ai_usage;
create policy "pemakaian dibaca sendiri" on public.ai_usage
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "pemakaian ditambah sendiri" on public.ai_usage;
create policy "pemakaian ditambah sendiri" on public.ai_usage
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "langganan dibaca sendiri" on public.langganan;
create policy "langganan dibaca sendiri" on public.langganan
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "rhk nonaktif milik sendiri" on public.rhk_nonaktif;
create policy "rhk nonaktif milik sendiri" on public.rhk_nonaktif
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.rhk r where r.id = rhk_id and r.user_id = (select auth.uid()))
  );

drop policy if exists "ingatan milik sendiri" on public.ingatan;
create policy "ingatan milik sendiri" on public.ingatan
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
