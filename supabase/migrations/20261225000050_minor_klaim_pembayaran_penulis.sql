-- Catatan minor P2: setel p_dibuat_oleh dan p_idempotency_key secara eksplisit pada klaim_pembayaran_tertunda_saya()
-- agar jejak aktor tercatat sebagai sistem (bukan email pengguna dari auth.jwt()).

create or replace function public.klaim_pembayaran_tertunda_saya()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_row record;
  v_bayar_id uuid;
  v_hasil jsonb;
  v_diklaim int := 0;
  v_total_kredit int := 0;
begin
  if v_uid is null then
    return jsonb_build_object('diklaim', 0, 'totalKredit', 0);
  end if;

  select email into v_email
  from auth.users
  where id = v_uid
    and email is not null
    and email_confirmed_at is not null;

  if v_email is null or trim(v_email) = '' then
    return jsonb_build_object('diklaim', 0, 'totalKredit', 0);
  end if;

  for v_row in
    select *
    from public.pembayaran_tertunda
    where status = 'menunggu_akun'
      and lower(email) = lower(trim(v_email))
    order by created_at asc
    for update skip locked
  loop
    perform pg_advisory_xact_lock(hashtext('bayar_otomatis:' || v_row.referensi));

    select id into v_bayar_id
    from public.pembayaran
    where referensi = v_row.referensi
    limit 1;

    if v_bayar_id is not null then
      update public.pembayaran_tertunda
      set status = 'diklaim',
          pembayaran_id = v_bayar_id,
          diklaim_pada = now()
      where id = v_row.id;
    else
      v_hasil := public.admin_catat_pembayaran(
        v_email,
        v_row.paket,
        v_row.kredit,
        v_row.nominal,
        v_row.penyedia,
        v_row.referensi,
        'sistem:klaim_pembayaran_tertunda',
        'klaim:' || v_row.referensi
      );

      update public.pembayaran_tertunda
      set status = 'diklaim',
          pembayaran_id = (v_hasil->>'id')::uuid,
          diklaim_pada = now()
      where id = v_row.id;

      v_diklaim := v_diklaim + 1;
      v_total_kredit := v_total_kredit + v_row.kredit;
    end if;
  end loop;

  return jsonb_build_object('diklaim', v_diklaim, 'totalKredit', v_total_kredit);
end;
$$;

revoke all on function public.klaim_pembayaran_tertunda_saya() from public, anon;
grant execute on function public.klaim_pembayaran_tertunda_saya() to authenticated;
