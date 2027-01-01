// Uji alur Jejak Kinerja tanpa AI (tidak memakai kredit API). Butuh `npm run db:start` dan `npm run dev`.
// login OTP via Mailpit, endpoint app dengan cookie sesi, dan RLS.
const { createRequire } = require("node:module");
const { execSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const REPO = path.resolve(__dirname, "..");
const req = createRequire(REPO + "/package.json");
const { createServerClient } = req("@supabase/ssr");

// Nilai dari .env.local; env proses didahulukan supaya uji bisa diarahkan ke stack atau port lain.
const berkasEnv = fs.existsSync(REPO + "/.env.local") ? fs.readFileSync(REPO + "/.env.local", "utf8") : "";
const env = {
  ...Object.fromEntries(
    berkasEnv.split("\n").filter((l) => l.includes("=") && !l.startsWith("#"))
      .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
  ),
  ...process.env,
};
const URL_SB = env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const APP = process.env.APP_URL || "http://localhost:3000";
const MAILPIT = env.MAILPIT_URL || "http://127.0.0.1:54324";

// Tahun, tanggal, dan triwulan uji mengikuti waktu berjalan (Asia/Jakarta) agar skrip berlaku sepanjang tahun.
const HARI_INI = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
const TAHUN_UJI = Number(HARI_INI.slice(0, 4));
const TW_UJI = `TW${Math.ceil(Number(HARI_INI.slice(5, 7)) / 3)}`;
const TANGGAL_LOG = HARI_INI;
const TANGGAL_EDIT = `${TAHUN_UJI}-01-01`;

let gagal = 0;
function cek(nama, ok, info = "") {
  console.log(`${ok ? "OK  " : "GAGAL"} ${nama}${info ? " — " + info : ""}`);
  if (!ok) gagal++;
}

function querySql(sql) {
  return execSync(
    `docker exec supabase_db_jejak-kinerja psql -U postgres -d postgres -t -A -c "${sql.replace(/"/g, '\\"')}"`,
    { encoding: "utf8" },
  ).trim();
}

async function masuk(email) {
  const jar = new Map();
  const sb = createServerClient(URL_SB, KEY, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
    },
  });
  // Jangan menghapus isi Mailpit: uji lain bisa sedang menunggu kodenya. Email dicari per penerima.
  const { error } = await sb.auth.signInWithOtp({ email });
  if (error) throw error;
  let kode = null;
  for (let i = 0; i < 20 && !kode; i++) {
    await new Promise((r) => setTimeout(r, 300));
    const daftar = await (await fetch(`${MAILPIT}/api/v1/messages`)).json();
    const m = daftar.messages?.find((x) => x.To?.some((t) => t.Address === email));
    if (m) {
      const isi = await (await fetch(`${MAILPIT}/api/v1/message/${m.ID}`)).json();
      kode = (isi.Text || isi.HTML || "").match(/\b(\d{6})\b/)?.[1] ?? null;
    }
  }
  if (!kode) throw new Error("kode OTP tidak ditemukan di Mailpit");
  const { data, error: e2 } = await sb.auth.verifyOtp({ email, token: kode, type: "email" });
  if (e2) throw e2;
  const cookie = [...jar].map(([n, v]) => `${n}=${v}`).join("; ");
  return { sb, user: data.user, cookie };
}

async function app(cookie, path, init = {}) {
  const res = await fetch(APP + path, {
    redirect: "manual",
    ...init,
    headers: {
      ...(cookie ? { cookie } : {}),
      "Content-Type": "application/json",
      Origin: APP,
      "Sec-Fetch-Site": "same-origin",
      ...(init.headers || {}),
    },
  });
  const teks = await res.text();
  let json = null;
  try { json = JSON.parse(teks); } catch {}
  return { status: res.status, teks, json };
}

const DRAF = {
  dokumenDikenali: true, tahun: TAHUN_UJI, periode: `01 Januari ${TAHUN_UJI} s/d 31 Desember ${TAHUN_UJI}`, pendekatan: "Kualitatif",
  instansi: "Universitas Contoh",
  pegawai: { nama: "Dosen Contoh, S.T., M.T.", nip: "199001012020121001", pangkatGol: "Penata Muda Tk. I (III/b)", jabatan: "Asisten Ahli", unitKerja: "Jurusan Contoh" },
  pejabatPenilai: { nama: "Ketua Jurusan Contoh", nip: null, pangkatGol: null, jabatan: "Ketua Jurusan", unitKerja: "Jurusan Contoh" },
  periodeEvaluasi: "triwulanan",
  rhk: [
    { code: "U-1", jenis: "Utama", title: "Terlaksananya pembelajaran mata kuliah sesuai RPS (Penugasan dari Ketua Jurusan)", shortTitle: "Pembelajaran Mata Kuliah", penugasanDari: ["Ketua Jurusan"],
      indikator: [{ teks: "Persentase perkuliahan terlaksana 100%", aspek: ["kuantitas"], target: { operator: "=", nilai: 100, satuan: "%", per: null, catatan: null }, jenisBukti: [], catatan: "" }],
      targetDeskripsi: "100% perkuliahan terlaksana", defaultSatuan: "Pertemuan" },
    { code: "T-1", jenis: "Tambahan", title: "Tim akreditasi program studi (Penugasan dari Dekan)", shortTitle: "Tim Akreditasi", penugasanDari: ["Dekan"],
      indikator: [{ teks: "SK Penugasan; Laporan Kegiatan", aspek: [], target: null, jenisBukti: ["SK Penugasan", "Laporan Kegiatan"], catatan: "" }],
      targetDeskripsi: "SK dan laporan tersedia", defaultSatuan: "Kegiatan" },
  ],
  perilaku: [], lampiran: { dukunganSumberDaya: [], skemaPertanggungjawaban: ["Dilaporkan setiap triwulan"], konsekuensi: [] },
  hitungan: { rhkUtamaDiDokumen: 1, rhkTambahanDiDokumen: 1 }, peringatan: [], dokumenLain: [],
};

(async () => {
  // 0. Pengujian Halaman Depan & Middleware Selamat Datang (Tamu vs Pengguna Masuk)
  const rTamu = await app("", "/");
  cek("GET / tanpa login me-rewrite ke selamat-datang", rTamu.status === 200 && rTamu.teks.includes("Jejak Kinerja") && rTamu.teks.includes("Ceritakan kegiatan harian Anda."));

  const rLanding = await app("", "/selamat-datang");
  cek("GET /selamat-datang langsung mengembalikan 200", rLanding.status === 200 && rLanding.teks.includes("Ceritakan kegiatan harian Anda."));

  const stamp = Date.now();
  const A = await masuk(`a${stamp}@contoh.test`);
  cek("pengguna A masuk dengan OTP", !!A.user);

  const rMasukLanding = await app(A.cookie, "/selamat-datang");
  cek("GET /selamat-datang saat sudah masuk dialihkan ke /", rMasukLanding.status === 307 || rMasukLanding.status === 308);

  const B = await masuk(`b${stamp}@contoh.test`);
  cek("pengguna B masuk dengan OTP", !!B.user);

  const { data: profil } = await A.sb.from("profiles").select("id").eq("id", A.user.id).maybeSingle();
  cek("profil dibuat otomatis oleh trigger", !!profil);

  let r = await app(A.cookie, "/");
  cek("beranda A tanpa Rencana SKP", r.status === 200 && r.teks.includes("Masukkan Rencana SKP"), `status ${r.status}`);

  r = await app(A.cookie, "/api/impor/simpan", { method: "POST", body: JSON.stringify(DRAF) });
  cek("simpan Rencana SKP", r.status === 200 && r.json?.jumlahRhk === 2, JSON.stringify(r.json));

  r = await app(A.cookie, "/rencana");
  cek("halaman Rencana SKP menampilkan RHK", r.teks.includes("Pembelajaran Mata Kuliah") && r.teks.includes("Tim Akreditasi"));

  r = await app(A.cookie, "/api/impor/simpan", { method: "POST", body: JSON.stringify(DRAF) });
  const { data: versi } = await A.sb.from("rencana_skp").select("versi, status").order("versi");
  cek("impor ulang mengarsipkan versi lama", JSON.stringify(versi) === JSON.stringify([{ versi: 1, status: "arsip" }, { versi: 2, status: "aktif" }]), JSON.stringify(versi));

  const { data: rhkA } = await A.sb.from("rhk").select("id, code, rencana_skp!inner(status)").eq("rencana_skp.status", "aktif").order("urutan");
  const u1 = rhkA.find((x) => x.code === "U-1");

  r = await app(A.cookie, "/api/log", { method: "POST", body: JSON.stringify({
    tanggal: TANGGAL_LOG, rhkId: u1.id, namaAktivitas: "Perkuliahan Statistika Kelas B Pertemuan ke-9",
    deskripsi: "Terlaksana perkuliahan Statistika Kelas B pertemuan ke-9; presensi terinput di sistem akademik.",
    kuantitas: 1, satuan: "Pertemuan", dokumenPendukung: ["Presensi", "BAP"], isHoliday: false }) });
  cek("simpan log", r.status === 200 && !!r.json?.id, JSON.stringify(r.json));
  const logId = r.json?.id;

  r = await app(A.cookie, "/api/log", { method: "POST", body: JSON.stringify({
    tanggal: TANGGAL_LOG, rhkId: null, namaAktivitas: "x", deskripsi: "deskripsi cukup panjang", kuantitas: 1, satuan: "x", dokumenPendukung: [], isHoliday: false }) });
  cek("log tanpa RHK ditolak", r.status === 400, r.json?.galat);

  r = await app(A.cookie, `/log?tw=${TW_UJI}`);
  cek("halaman Log menampilkan log + tombol salin", r.teks.includes("Pertemuan ke-9") && r.teks.includes("Salin"));

  r = await app(A.cookie, "/api/realisasi/simpan", { method: "POST", body: JSON.stringify({ rhkId: u1.id, periode: TW_UJI, tahun: TAHUN_UJI, teks: "Terlaksana 1 pertemuan; Sumber data: Presensi;" }) });
  cek("simpan realisasi", r.status === 200, JSON.stringify(r.json));
  r = await app(A.cookie, `/realisasi?periode=${TW_UJI}`);
  cek("halaman Realisasi menampilkan teks tersimpan", r.teks.includes("Terlaksana 1 pertemuan"));

  // Tambah entri log bertanggal masa depan (terjadwal) untuk A
  const besok = new Date(`${HARI_INI}T00:00:00Z`);
  besok.setUTCDate(besok.getUTCDate() + 1);
  const tanggalMasaDepan = besok.toISOString().slice(0, 10);
  let jadwalLogId = null;
  if (tanggalMasaDepan.startsWith(String(TAHUN_UJI))) {
    const rJadwal = await app(A.cookie, "/api/log", { method: "POST", body: JSON.stringify({
      tanggal: tanggalMasaDepan, rhkId: u1.id, namaAktivitas: "Jadwal Evaluasi Akhir Semester Statistika",
      deskripsi: "Rencana pelaksanaan evaluasi akhir semester di ruang kelas dan pengawasan.",
      kuantitas: 2, satuan: "Pertemuan", dokumenPendukung: ["Jadwal"], isHoliday: false }) });
    cek("simpan log terjadwal (masa depan)", rJadwal.status === 200 && !!rJadwal.json?.id, JSON.stringify(rJadwal.json));
    jadwalLogId = rJadwal.json?.id ?? null;

    // Verifikasi statistik RHK ber-RLS & logika isTerjadwal
    const rStatsA = await app(A.cookie, `/api/rhk/statistik?rhkId=${u1.id}`);
    const statU1A = rStatsA.json?.stats?.[u1.id];
    cek("Log terjadwal tidak masuk hitungan realisasi",
      statU1A && statU1A.totalLogs === 1 && statU1A.totalOutput === 1 && statU1A.terjadwal === 1,
      JSON.stringify(statU1A)
    );
  } else {
    console.log(`LEWAT simpan log terjadwal (masa depan) — besok (${tanggalMasaDepan}) sudah tahun berikutnya`);
  }

  const rStatsB = await app(B.cookie, `/api/rhk/statistik?rhkId=${u1.id}`);
  const statU1B = rStatsB.json?.stats?.[u1.id];
  cek("Statistik hanya menghitung log milik user yang login",
    !statU1B || statU1B.totalLogs === 0,
    JSON.stringify(statU1B)
  );

  // Verifikasi ekspor CSV ber-RLS dan UTF-8 BOM
  const resCsvA = await fetch(`${APP}/api/log/ekspor?tw=${TW_UJI}`, { headers: { cookie: A.cookie } });
  const bufA = Buffer.from(await resCsvA.arrayBuffer());
  const hasBomA = bufA[0] === 0xEF && bufA[1] === 0xBB && bufA[2] === 0xBF;
  const teksCsvA = bufA.toString("utf8");
  cek("Ekspor CSV A menghasilkan UTF-8 BOM dan data kegiatan",
    resCsvA.status === 200 && hasBomA && teksCsvA.includes("Perkuliahan Statistika Kelas B Pertemuan ke-9")
  );

  const resCsvB = await fetch(`${APP}/api/log/ekspor?tw=${TW_UJI}`, { headers: { cookie: B.cookie } });
  const bufB = Buffer.from(await resCsvB.arrayBuffer());
  const teksCsvB = bufB.toString("utf8");
  cek("Ekspor CSV hanya berisi data milik user yang login",
    resCsvB.status === 200 && !teksCsvB.includes("Perkuliahan Statistika")
  );

  // RLS: B tidak melihat dan tidak bisa mengubah data A.
  const { data: logB } = await B.sb.from("logs").select("id");
  cek("RLS: B tidak melihat log A", logB.length === 0);
  const { data: rencanaB } = await B.sb.from("rencana_skp").select("id");
  cek("RLS: B tidak melihat Rencana SKP A", rencanaB.length === 0);
  r = await app(B.cookie, `/api/log/${logId}`, { method: "DELETE" });
  cek("B tidak bisa menghapus log A", r.status === 404, `status ${r.status}`);
  r = await app(B.cookie, "/api/log", { method: "POST", body: JSON.stringify({
    tanggal: TANGGAL_LOG, rhkId: u1.id, namaAktivitas: "susup", deskripsi: "mencoba memakai RHK pengguna lain", kuantitas: 1, satuan: "x", dokumenPendukung: [], isHoliday: false }) });
  cek("B tidak bisa memakai RHK A", r.status === 400, r.json?.galat);
  r = await app(B.cookie, "/api/realisasi/simpan", { method: "POST", body: JSON.stringify({ rhkId: u1.id, periode: TW_UJI, tahun: TAHUN_UJI, teks: "timpa" }) });
  cek("B tidak bisa menimpa realisasi A", r.status === 400, r.json?.galat);

  // Pemeriksaan PUT /api/log/[id]
  // 1. Pengguna A bisa mengubah lognya sendiri (200 dan isinya berubah)
  r = await app(A.cookie, `/api/log/${logId}`, {
    method: "PUT",
    body: JSON.stringify({
      tanggal: TANGGAL_EDIT,
      rhkId: u1.id,
      namaAktivitas: "Perkuliahan Statistika Kelas B Pertemuan ke-9 (diedit)",
      deskripsi: "Terlaksana perkuliahan Statistika Kelas B pertemuan ke-9; presensi terinput di sistem akademik (diedit).",
      kuantitas: 1,
      satuan: "Pertemuan",
      dokumenPendukung: ["Presensi", "BAP"],
      isHoliday: false,
    }),
  });
  const { data: logDiedit } = await A.sb.from("logs").select("nama_aktivitas, tanggal").eq("id", logId).single();
  cek("pengguna A bisa mengubah lognya sendiri", r.status === 200 && logDiedit?.nama_aktivitas?.includes("(diedit)") && logDiedit?.tanggal === TANGGAL_EDIT, JSON.stringify(r.json));

  // 2. Pengguna B tidak bisa mengubah log A (404)
  r = await app(B.cookie, `/api/log/${logId}`, {
    method: "PUT",
    body: JSON.stringify({
      tanggal: TANGGAL_LOG,
      rhkId: u1.id,
      namaAktivitas: "B mencoba mengubah log A",
      deskripsi: "deskripsi usaha ubah oleh pengguna B",
      kuantitas: 1,
      satuan: "Pertemuan",
      dokumenPendukung: [],
      isHoliday: false,
    }),
  });
  cek("pengguna B tidak bisa mengubah log A", r.status === 404, `status ${r.status}`);

  // 3. RHK milik pengguna lain ditolak (400)
  const C = await masuk(`c${stamp}@contoh.test`);
  await app(C.cookie, "/api/impor/simpan", { method: "POST", body: JSON.stringify(DRAF) });
  const { data: rhkC } = await C.sb.from("rhk").select("id").order("urutan");
  const rhkMilikC = rhkC?.[0]?.id;

  r = await app(A.cookie, `/api/log/${logId}`, {
    method: "PUT",
    body: JSON.stringify({
      tanggal: TANGGAL_EDIT,
      rhkId: rhkMilikC,
      namaAktivitas: "A mencoba memakai RHK milik pengguna lain",
      deskripsi: "deskripsi pengujian RHK orang lain",
      kuantitas: 1,
      satuan: "Pertemuan",
      dokumenPendukung: [],
      isHoliday: false,
    }),
  });
  cek("RHK milik pengguna lain ditolak saat update log", r.status === 400, r.json?.galat);

  // RLS langganan: pengguna tidak bisa menambah atau mengubah baris langganan sendiri.
  const { error: eLanggananIns } = await A.sb.from("langganan").insert({
    user_id: A.user.id,
    berbayar_sampai: "2030-01-01",
  });
  cek("RLS: pengguna tidak bisa menyisipkan baris langganan sendiri", !!eLanggananIns);

  const { error: eLanggananUpd, data: dLanggananUpd } = await A.sb
    .from("langganan")
    .update({ berbayar_sampai: "2030-01-01" })
    .eq("user_id", A.user.id)
    .select();
  cek("RLS: pengguna tidak bisa mengubah baris langganan sendiri", !!eLanggananUpd || !dLanggananUpd || dLanggananUpd.length === 0);

  const { data: langgananA, error: eLanggananSel } = await A.sb
    .from("langganan")
    .select("*")
    .eq("user_id", A.user.id);
  cek("RLS: pengguna bisa membaca langganan sendiri", !eLanggananSel && Array.isArray(langgananA));

  // ai_usage: INSERT langsung dari pengguna dicabut (hardening 0040), dan baris dari server tidak bisa dihapus pengguna.
  const { error: eUsageIns } = await A.sb.from("ai_usage").insert({ user_id: A.user.id, fitur: "log", model: "uji", input_tokens: 1, permintaan_id: crypto.randomUUID() });
  cek("pengguna tidak bisa menyisipkan ai_usage langsung", !!eUsageIns, eUsageIns?.message);
  const idUsageUji = crypto.randomUUID();
  querySql(`INSERT INTO public.ai_usage (user_id, fitur, model, input_tokens, output_tokens, permintaan_id) VALUES ('${A.user.id}', 'log', 'uji', 0, 0, '${idUsageUji}');`);
  await A.sb.from("ai_usage").delete().eq("user_id", A.user.id);
  const { data: usage } = await A.sb.from("ai_usage").select("id").eq("user_id", A.user.id);
  cek("ai_usage tidak bisa dihapus pengguna", (usage?.length ?? 0) === 1, `sisa=${usage?.length ?? 0}`);
  querySql(`DELETE FROM public.ai_usage WHERE permintaan_id = '${idUsageUji}';`);

  if (jadwalLogId) {
    await app(A.cookie, `/api/log/${jadwalLogId}`, { method: "DELETE" });
  }
  r = await app(A.cookie, `/api/log/${logId}`, { method: "DELETE" });
  cek("A menghapus lognya sendiri", r.status === 200);

  // Tanpa memanggil AI: pengguna tanpa Rencana SKP ditolak sebelum model dipanggil.
  r = await app(B.cookie, "/api/catat", { method: "POST", body: JSON.stringify({ pesan: "tadi mengajar" }) });
  cek("catat tanpa Rencana SKP ditolak dengan pesan jelas", r.status === 400 && /Rencana SKP/.test(r.json?.galat ?? ""), r.json?.galat);

  // Kredit (migrasi 0020): pemakaian yang dicatat memotong kredit, pengguna tidak bisa menambah kredit sendiri.
  const { data: saldoAwal } = await A.sb.rpc("saldo_kredit");
  cek("akun baru menerima kredit gratis", Number(saldoAwal?.saldo) > 0, JSON.stringify(saldoAwal));
  const { error: eMutasi } = await A.sb.from("kredit_mutasi").insert({ user_id: A.user.id, jumlah: 9999, jenis: "beli" });
  cek("RLS: pengguna tidak bisa menambah mutasi kredit sendiri", !!eMutasi);
  const { error: eAdmin } = await A.sb.rpc("admin_tambah_kredit", { p_email: `a${stamp}@contoh.test`, p_jumlah: 9999 });
  cek("pengguna tidak bisa memanggil admin_tambah_kredit", !!eAdmin);
  const { error: eTahanAsing } = await A.sb.rpc("tahan_kredit", { p_fitur: "bebas", p_permintaan_id: crypto.randomUUID() });
  cek("tahan_kredit menolak fitur yang tidak dikenal", !!eTahanAsing);
  // Habiskan kredit lewat pemakaian server via psql admin (trigger ai_usage_tagih tetap menagih: 1000 token output = 1 kredit).
  querySql(
    `INSERT INTO public.ai_usage (user_id, fitur, model, output_tokens, permintaan_id) VALUES ('${A.user.id}', 'log', 'uji', ${Number(saldoAwal?.saldo ?? 0) * 1000}, '${crypto.randomUUID()}');`,
  );
  const { data: saldoHabis } = await A.sb.rpc("saldo_kredit");
  cek("pemakaian AI dari server tetap memotong kredit", Number(saldoHabis?.saldo) <= 0, JSON.stringify(saldoHabis));
  r = await app(A.cookie, "/api/catat", { method: "POST", body: JSON.stringify({ pesan: "mengajar lagi" }) });
  cek("catat ditolak 402 saat kredit habis", r.status === 402 && r.json?.kreditHabis === true, JSON.stringify(r.json));
  r = await app(A.cookie, "/api/realisasi", { method: "POST", body: JSON.stringify({ periode: TW_UJI, rhkCode: "U-1" }) });
  cek("realisasi ditolak 402 saat kredit habis (atau tanpa log, 200 tanpa AI)", r.status === 402 || r.status === 200, JSON.stringify(r.json));
  // Pengguna tidak bisa memundurkan waktu pemakaian (created_at dikunci).
  const { error: galatWaktu } = await A.sb.from("ai_usage").insert({ user_id: A.user.id, fitur: "realisasi", model: "uji", created_at: "2020-01-01T00:00:00Z" });
  cek("pengguna tidak bisa mengisi created_at ai_usage", !!galatWaktu, galatWaktu?.message);
  const formImpor = new FormData();
  formImpor.set("teks", "Rencana SKP dosen lengkap ".repeat(20));
  const resImpor = await fetch(APP + "/api/impor", {
    method: "POST",
    headers: { cookie: A.cookie, Origin: APP, "Sec-Fetch-Site": "same-origin" },
    body: formImpor,
  });
  const jsonImpor = await resImpor.json().catch(() => null);
  cek("impor ditolak 402 saat kredit habis", resImpor.status === 402 && jsonImpor?.kreditHabis === true, JSON.stringify(jsonImpor));

  // 4. Pengujian Fitur Hapus Akun (Hak PDP) & RPC hapus_akun_saya
  const D = await masuk(`d${stamp}@contoh.test`);
  await app(D.cookie, "/api/impor/simpan", { method: "POST", body: JSON.stringify(DRAF) });
  const { data: rhkD } = await D.sb.from("rhk").select("id").order("urutan");
  await app(D.cookie, "/api/log", {
    method: "POST",
    body: JSON.stringify({
      tanggal: `${TAHUN_UJI}-10-28`,
      rhkId: rhkD[0].id,
      namaAktivitas: "Kegiatan Pengguna D",
      deskripsi: "Deskripsi kegiatan D untuk pengujian hapus akun",
      kuantitas: 1,
      satuan: "Kegiatan",
      dokumenPendukung: [],
      isHoliday: false,
    }),
  });

  const { data: logDSebelum } = await D.sb.from("logs").select("id");
  const { data: rencanaDSebelum } = await D.sb.from("rencana_skp").select("id");
  cek("data D sebelum dihapus tersimpan", logDSebelum?.length === 1 && rencanaDSebelum?.length === 1);

  const { data: rencanaASebelum } = await A.sb.from("rencana_skp").select("id");
  cek("data A utuh sebelum penghapusan D", rencanaASebelum?.length >= 1);

  let rHapus = await app(D.cookie, "/api/pengguna/hapus", { method: "POST", body: JSON.stringify({ konfirmasi: "SALAH" }) });
  cek("hapus akun tanpa konfirmasi 'HAPUS' ditolak 400", rHapus.status === 400);

  rHapus = await app(D.cookie, "/api/pengguna/hapus", { method: "POST", body: JSON.stringify({ konfirmasi: "HAPUS" }) });
  cek("hapus akun berhasil 200", rHapus.status === 200);

  const { data: profilDSesudah } = await A.sb.from("profiles").select("id").eq("id", D.user.id);
  const { data: rencanaDSesudah } = await A.sb.from("rencana_skp").select("id").eq("user_id", D.user.id);
  const { data: logDSesudah } = await A.sb.from("logs").select("id").eq("user_id", D.user.id);
  cek("setelah dihapus, data pengguna D hilang",
    (!profilDSesudah || profilDSesudah.length === 0) &&
    (!rencanaDSesudah || rencanaDSesudah.length === 0) &&
    (!logDSesudah || logDSesudah.length === 0)
  );

  const { data: rencanaASesudah } = await A.sb.from("rencana_skp").select("id");
  cek("setelah D dihapus, data pengguna A tetap utuh", rencanaASesudah?.length === rencanaASebelum?.length);

  // 5. Pengujian Tahap 1 Multi-Portal (migrasi 0051 & 0052)
  const M = await masuk(`mp${stamp}@contoh.test`);
  // (a) Simpan realisasi OSDM sesudah migrasi 0051 (0 galat 42P10, upsert berulang sukses)
  const rOsdm = await app(M.cookie, "/api/impor/simpan", { method: "POST", body: JSON.stringify(DRAF) });
  const { data: rhkOsdmList } = await M.sb.from("rhk").select("id, code").eq("rencana_id", rOsdm.json?.id).order("urutan");
  const rhkOsdmId = rhkOsdmList?.[0]?.id;
  const rRealOsdm1 = await app(M.cookie, "/api/realisasi/simpan", {
    method: "POST",
    body: JSON.stringify({ rhkId: rhkOsdmId, periode: "TW4", tahun: TAHUN_UJI, teks: "Realisasi OSDM awal" }),
  });
  const rRealOsdm2 = await app(M.cookie, "/api/realisasi/simpan", {
    method: "POST",
    body: JSON.stringify({ rhkId: rhkOsdmId, periode: "TW4", tahun: TAHUN_UJI, teks: "Realisasi OSDM diperbarui" }),
  });
  cek("(a) simpan & upsert realisasi OSDM pascamigrasi 0051 tanpa galat 42P10", rRealOsdm1.status === 200 && rRealOsdm2.status === 200, `s1=${rRealOsdm1.status}, s2=${rRealOsdm2.status}`);

  // (b) 1 SKP OSDM + 1 SKP BKN aktif pada tahun sama
  const { data: bkn1, error: errBkn1 } = await M.sb
    .from("rencana_skp")
    .insert({
      user_id: M.user.id,
      tahun: TAHUN_UJI,
      versi: 1,
      status: "aktif",
      portal: "bkn",
      eksternal_id: `bkn1-${stamp}`,
      periode_mulai: `${TAHUN_UJI}-01-01`,
      periode_akhir: `${TAHUN_UJI}-06-30`,
      label_periode: `1 Jan - 30 Jun ${TAHUN_UJI}`,
      status_portal: "persetujuan",
      periode_evaluasi: "bulanan",
      dokumen: { pendekatan: "Kuantitatif", periode: `1 Jan - 30 Jun ${TAHUN_UJI}` },
    })
    .select("id")
    .single();
  const { data: rhkBkn1, error: errRhkBkn1 } = await M.sb
    .from("rhk")
    .insert({
      user_id: M.user.id,
      rencana_id: bkn1?.id,
      urutan: 1,
      code: "U-1",
      jenis: "Utama",
      title: "RHK BKN Pertama",
      short_title: "RHK BKN 1",
      eksternal_id: `rhk-bkn1-${stamp}`,
      rhk_pimpinan: "RHK Pimpinan A",
    })
    .select("id")
    .single();
  cek(`(b) 1 SKP OSDM + 1 SKP BKN aktif bersamaan pada tahun ${TAHUN_UJI}`, !errBkn1 && !errRhkBkn1 && !!bkn1?.id && !!rhkBkn1?.id, errBkn1?.message || errRhkBkn1?.message || "");

  const rLogBkn = await app(M.cookie, "/api/log", {
    method: "POST",
    body: JSON.stringify({
      tanggal: `${TAHUN_UJI}-06-15`,
      rhkId: rhkBkn1?.id,
      namaAktivitas: "Aktivitas SKP BKN 1",
      deskripsi: "Catatan kegiatan untuk menguji penyimpanan log ke SKP BKN 1",
      kuantitas: 1,
      satuan: "Laporan",
      dokumenPendukung: [],
      isHoliday: false,
    }),
  });
  const rRealBkn = await app(M.cookie, "/api/realisasi/simpan", {
    method: "POST",
    body: JSON.stringify({ rhkId: rhkBkn1?.id, periode: "TW2", tahun: TAHUN_UJI, teks: "Realisasi BKN" }),
  });
  const rHalamanBeranda = await app(M.cookie, "/");
  const rHalamanRencana = await app(M.cookie, `/rencana?rencana=${bkn1?.id}`);
  cek(
    "(b) log & realisasi BKN tersimpan benar dan halaman web bebas galat maybeSingle",
    rLogBkn.status === 200 && rRealBkn.status === 200 && rHalamanBeranda.status === 200 && rHalamanRencana.status === 200,
    `log=${rLogBkn.status}, real=${rRealBkn.status}, home=${rHalamanBeranda.status}, ren=${rHalamanRencana.status}`,
  );

  // (c) 2 SKP BKN dalam 1 tahun dan periode B01 sampai B12 + Final + rencana_aksi + bukti_dukung
  const { data: bkn2, error: errBkn2 } = await M.sb
    .from("rencana_skp")
    .insert({
      user_id: M.user.id,
      tahun: TAHUN_UJI,
      versi: 1,
      status: "aktif",
      portal: "bkn",
      eksternal_id: `bkn2-${stamp}`,
      periode_mulai: `${TAHUN_UJI}-07-01`,
      periode_akhir: `${TAHUN_UJI}-12-31`,
      label_periode: `1 Jul - 31 Des ${TAHUN_UJI}`,
      status_portal: "persetujuan",
      periode_evaluasi: "bulanan",
      dokumen: { pendekatan: "Kualitatif", periode: `1 Jul - 31 Des ${TAHUN_UJI}` },
    })
    .select("id")
    .single();
  const { data: rhkBkn2 } = await M.sb
    .from("rhk")
    .insert({
      user_id: M.user.id,
      rencana_id: bkn2?.id,
      urutan: 1,
      code: "U-1",
      jenis: "Utama",
      title: "RHK BKN Kedua",
      short_title: "RHK BKN 2",
      eksternal_id: `rhk-bkn2-${stamp}`,
    })
    .select("id")
    .single();
  const semuaBulan = ["B01", "B02", "B03", "B04", "B05", "B06", "B07", "B08", "B09", "B10", "B11", "B12", "Final"];
  const { error: errBulan } = await M.sb.from("realisasi").insert(
    semuaBulan.map((periode) => ({
      user_id: M.user.id,
      rhk_id: rhkBkn2?.id,
      indikator_kunci: "ind-1",
      periode,
      tahun: TAHUN_UJI,
      teks: `14 dok (${periode})`,
      sumber_data: "SIMPEG",
    })),
  );
  const { data: raRow, error: errRa } = await M.sb
    .from("rencana_aksi")
    .insert({
      user_id: M.user.id,
      rhk_id: rhkBkn2?.id,
      indikator_kunci: "ind-1",
      periode: "B07",
      tahun: TAHUN_UJI,
      urutan: 1,
      deskripsi: "Menyusun laporan bulanan Juli",
      target: "1 Laporan",
    })
    .select("id, updated_at")
    .single();
  const { data: bdRow, error: errBd } = await M.sb
    .from("bukti_dukung")
    .insert({
      user_id: M.user.id,
      rhk_id: rhkBkn2?.id,
      indikator_kunci: "ind-1",
      periode: "B07",
      tahun: TAHUN_UJI,
      nama: `Laporan Juli ${TAHUN_UJI}`,
      url: `https://drive.google.com/file/d/uji-juli-${TAHUN_UJI}`,
      log_id: rLogBkn.json?.id ?? null,
    })
    .select("id, updated_at")
    .single();
  cek(
    "(c) 2 SKP BKN aktif dalam 1 tahun, periode B01-B12 & Final, rencana_aksi, dan bukti_dukung berhasil",
    !errBkn2 && !errBulan && !errRa && !errBd && !!raRow?.id && !!bdRow?.id,
    errBkn2?.message || errBulan?.message || errRa?.message || errBd?.message || "",
  );

  // (d) RLS lintas pengguna, revoke anon, trigger sentuh_updated_at, dan indeks diinput_portal_at
  const { data: raLintas } = await B.sb.from("rencana_aksi").select("id").eq("id", raRow?.id);
  const { data: bdLintas } = await B.sb.from("bukti_dukung").select("id").eq("id", bdRow?.id);
  await new Promise((res) => setTimeout(res, 50));
  const { data: raUpd } = await M.sb
    .from("rencana_aksi")
    .update({ target: "2 Laporan" })
    .eq("id", raRow?.id)
    .select("updated_at")
    .single();
  const { data: bdUpd } = await M.sb
    .from("bukti_dukung")
    .update({ nama: `Laporan Juli ${TAHUN_UJI} Revisi` })
    .eq("id", bdRow?.id)
    .select("updated_at")
    .single();
  cek(
    "(d) RLS isolasi & trigger sentuh_updated_at pada rencana_aksi dan bukti_dukung",
    (raLintas?.length ?? 0) === 0 &&
      (bdLintas?.length ?? 0) === 0 &&
      new Date(raUpd?.updated_at || 0).getTime() > new Date(raRow?.updated_at || 0).getTime() &&
      new Date(bdUpd?.updated_at || 0).getTime() > new Date(bdRow?.updated_at || 0).getTime(),
  );

  const anonRa = querySql("SELECT has_table_privilege('anon', 'public.rencana_aksi', 'SELECT');");
  const anonBd = querySql("SELECT has_table_privilege('anon', 'public.bukti_dukung', 'SELECT');");
  const idxCount = querySql(
    "SELECT count(*) FROM pg_indexes WHERE schemaname = 'public' AND indexname IN ('realisasi_diinput_portal', 'rencana_aksi_diinput_portal', 'bukti_dukung_diinput_portal');",
  );
  cek(
    "(d) revoke anon dan 3 indeks parsial diinput_portal_at tersedia",
    anonRa === "f" && anonBd === "f" && idxCount === "3",
    `anonRa=${anonRa}, anonBd=${anonBd}, idx=${idxCount}`,
  );

  // ---------- Skenario Tahap 2 multi-portal ----------
  // 1. PATCH /api/pengguna/profil portal_bawaan -> bkn -> osdm
  const rProfBkn = await app(M.cookie, "/api/pengguna/profil", {
    method: "PATCH",
    body: JSON.stringify({ portal_bawaan: "bkn" }),
  });
  const dbProfBkn = querySql(`SELECT portal_bawaan FROM public.profiles WHERE id = '${M.user.id}';`);
  const rProfOsdm = await app(M.cookie, "/api/pengguna/profil", {
    method: "PATCH",
    body: JSON.stringify({ portal_bawaan: "osdm" }),
  });
  const dbProfOsdm = querySql(`SELECT portal_bawaan FROM public.profiles WHERE id = '${M.user.id}';`);
  const rProfBad = await app(M.cookie, "/api/pengguna/profil", {
    method: "PATCH",
    body: JSON.stringify({ portal_bawaan: "salah" }),
  });
  cek(
    "Tahap 2: PATCH /api/pengguna/profil portal_bawaan (bkn, osdm, tolak invalid)",
    rProfBkn.status === 200 && dbProfBkn === "bkn" && rProfOsdm.status === 200 && dbProfOsdm === "osdm" && rProfBad.status === 400,
    `bkn=${rProfBkn.status}/${dbProfBkn}, osdm=${rProfOsdm.status}/${dbProfOsdm}, bad=${rProfBad.status}`,
  );

  // 2. CRUD /api/rencana-aksi untuk SKP BKN periode B07 + tolak deskripsi > 255
  const rRaBad = await app(M.cookie, "/api/rencana-aksi", {
    method: "POST",
    body: JSON.stringify({
      rhkId: rhkBkn2?.id,
      indikatorKunci: "ind-1",
      periode: "B07",
      tahun: TAHUN_UJI,
      deskripsi: "x".repeat(256),
      target: "1 Laporan",
    }),
  });
  const rRaPost = await app(M.cookie, "/api/rencana-aksi", {
    method: "POST",
    body: JSON.stringify({
      rhkId: rhkBkn2?.id,
      indikatorKunci: "ind-1",
      periode: "B07",
      tahun: TAHUN_UJI,
      deskripsi: "Menyelesaikan rekap kinerja bulan Juli",
      target: "1 Rekap",
    }),
  });
  const raBaruId = rRaPost.json?.id;
  const rRaGet = await app(M.cookie, `/api/rencana-aksi?rhkId=${rhkBkn2?.id}&periode=B07&tahun=${TAHUN_UJI}`);
  const rRaPatch = await app(M.cookie, "/api/rencana-aksi", {
    method: "PATCH",
    body: JSON.stringify({ id: raBaruId, target: "2 Rekap" }),
  });
  const rRaDel = await app(M.cookie, `/api/rencana-aksi?id=${raBaruId}`, { method: "DELETE" });
  cek(
    "Tahap 2: CRUD /api/rencana-aksi (B07) dan tolak deskripsi > 255",
    rRaBad.status === 400 &&
      rRaPost.status === 200 &&
      rRaGet.status === 200 &&
      (rRaGet.json?.items?.length ?? 0) >= 2 &&
      rRaPatch.status === 200 &&
      rRaPatch.json?.item?.target === "2 Rekap" &&
      rRaDel.status === 200,
    `bad=${rRaBad.status}, post=${rRaPost.status}, get=${rRaGet.status}, patch=${rRaPatch.status}, del=${rRaDel.status}`,
  );

  // 3. CRUD /api/bukti-dukung (normalisasi URL tanpa skema -> https://...) + tolak URL invalid
  const rBdBad = await app(M.cookie, "/api/bukti-dukung", {
    method: "POST",
    body: JSON.stringify({
      rhkId: rhkBkn2?.id,
      indikatorKunci: "ind-1",
      periode: "B07",
      tahun: TAHUN_UJI,
      nama: "Bukti Jahat",
      url: "javascript:alert(1)",
    }),
  });
  const rBdPost = await app(M.cookie, "/api/bukti-dukung", {
    method: "POST",
    body: JSON.stringify({
      rhkId: rhkBkn2?.id,
      indikatorKunci: "ind-1",
      periode: "B07",
      tahun: TAHUN_UJI,
      nama: "Rekap Juli Normalisasi",
      url: "drive.google.com/file/d/uji-normalisasi",
    }),
  });
  const bdBaruId = rBdPost.json?.id;
  const rBdGet = await app(M.cookie, `/api/bukti-dukung?rhkId=${rhkBkn2?.id}&periode=B07&tahun=${TAHUN_UJI}`);
  const rBdPatch = await app(M.cookie, "/api/bukti-dukung", {
    method: "PATCH",
    body: JSON.stringify({ id: bdBaruId, nama: "Rekap Juli Revisi" }),
  });
  const rBdDel = await app(M.cookie, `/api/bukti-dukung?id=${bdBaruId}`, { method: "DELETE" });
  cek(
    "Tahap 2: CRUD /api/bukti-dukung + normalisasi URL https:// + tolak URL invalid",
    rBdBad.status === 400 &&
      rBdPost.status === 200 &&
      rBdPost.json?.item?.url === "https://drive.google.com/file/d/uji-normalisasi" &&
      rBdGet.status === 200 &&
      (rBdGet.json?.items?.length ?? 0) >= 2 &&
      rBdPatch.status === 200 &&
      rBdPatch.json?.item?.nama === "Rekap Juli Revisi" &&
      rBdDel.status === 200,
    `bad=${rBdBad.status}, post=${rBdPost.status}, url=${rBdPost.json?.item?.url}, del=${rBdDel.status}`,
  );

  // 4. POST /api/realisasi/simpan B07 + indikatorKunci + tolak > 45 karakter untuk BKN
  const rSimpanBknOk = await app(M.cookie, "/api/realisasi/simpan", {
    method: "POST",
    body: JSON.stringify({
      rhkId: rhkBkn2?.id,
      indikatorKunci: "ind-1",
      periode: "B07",
      tahun: TAHUN_UJI,
      teks: "14 laporan bulanan",
      sumberData: "SIMPEG dan rekap presensi",
    }),
  });
  const rSimpanBknPanjang = await app(M.cookie, "/api/realisasi/simpan", {
    method: "POST",
    body: JSON.stringify({
      rhkId: rhkBkn2?.id,
      indikatorKunci: "ind-1",
      periode: "B07",
      tahun: TAHUN_UJI,
      teks: "x".repeat(46),
      sumberData: "SIMPEG",
    }),
  });
  cek(
    "Tahap 2: POST /api/realisasi/simpan B07 + indikatorKunci + tolak > 45 karakter BKN",
    rSimpanBknOk.status === 200 && rSimpanBknPanjang.status === 400,
    `ok=${rSimpanBknOk.status}, panjang=${rSimpanBknPanjang.status}`,
  );

  // Siapkan token ekstensi + status pernahBeli untuk akun M
  querySql(`INSERT INTO public.kredit_mutasi (user_id, jenis, jumlah, keterangan) VALUES ('${M.user.id}', 'beli', 2000, 'Uji Tahap 2');`);
  const tokenM = (await M.sb.auth.getSession()).data.session?.access_token ?? "";
  const extFetch = async (urlPath, init = {}) => {
    const res = await fetch(APP + urlPath, {
      ...init,
      headers: {
        Authorization: `Bearer ${tokenM}`,
        "Content-Type": "application/json",
        ...(init.headers || {}),
      },
    });
    const json = await res.json().catch(() => null);
    return { status: res.status, json };
  };

  // 5. GET /api/ekstensi/data?rencanaId=<bkn>&periode=B07
  const rExtData = await extFetch(`/api/ekstensi/data?rencanaId=${bkn2?.id}&periode=B07`);
  cek(
    "Tahap 2: GET /api/ekstensi/data mengembalikan daftarRencana, rencanaAksi, buktiDukung, sumberData, indikatorKunci",
    rExtData.status === 200 &&
      Array.isArray(rExtData.json?.daftarRencana) &&
      rExtData.json.daftarRencana.length >= 2 &&
      Array.isArray(rExtData.json?.rencanaAksi) &&
      rExtData.json.rencanaAksi.length >= 1 &&
      Array.isArray(rExtData.json?.buktiDukung) &&
      rExtData.json.buktiDukung.length >= 1 &&
      rExtData.json?.realisasi?.[0]?.indikatorKunci === "ind-1" &&
      rExtData.json?.realisasi?.[0]?.sumberData === "SIMPEG dan rekap presensi",
    `status=${rExtData.status}, ren=${rExtData.json?.daftarRencana?.length}, ra=${rExtData.json?.rencanaAksi?.length}, bd=${rExtData.json?.buktiDukung?.length}`,
  );

  // 6. POST /api/ekstensi/tandai untuk rencana_aksi, bukti_dukung, dan legacy logId
  const rTandaiRa = await extFetch("/api/ekstensi/tandai", {
    method: "POST",
    body: JSON.stringify({ jenis: "rencana_aksi", id: raRow?.id, sudah: true }),
  });
  const rTandaiBd = await extFetch("/api/ekstensi/tandai", {
    method: "POST",
    body: JSON.stringify({ jenis: "bukti_dukung", id: bdRow?.id, sudah: true }),
  });
  const rTandaiLog = await extFetch("/api/ekstensi/tandai", {
    method: "POST",
    body: JSON.stringify({ logId: rLogBkn.json?.id, sudah: true }),
  });
  cek(
    "Tahap 2: POST /api/ekstensi/tandai mendukung rencana_aksi, bukti_dukung, dan log legacy",
    rTandaiRa.status === 200 &&
      !!rTandaiRa.json?.diinputPortalAt &&
      rTandaiBd.status === 200 &&
      !!rTandaiBd.json?.diinputPortalAt &&
      rTandaiLog.status === 200 &&
      !!rTandaiLog.json?.diinputPortalAt,
    `ra=${rTandaiRa.status}, bd=${rTandaiBd.status}, log=${rTandaiLog.status}`,
  );

  // 7. POST /api/ekstensi/impor/rencana-aksi dan bukti-dukung + deduplikasi eksternal_id
  const raEksId = `ra-eks-${stamp}`;
  const bdEksId = `bd-eks-${stamp}`;
  const rImpRa1 = await extFetch("/api/ekstensi/impor/rencana-aksi", {
    method: "POST",
    body: JSON.stringify({
      tahun: TAHUN_UJI,
      periode: "B07",
      items: [{ rhkId: rhkBkn2?.id, indikatorKunci: "ind-1", deskripsi: "Sinkron awal BKN", target: "1 Dok", eksternalId: raEksId }],
    }),
  });
  const rImpRa2 = await extFetch("/api/ekstensi/impor/rencana-aksi", {
    method: "POST",
    body: JSON.stringify({
      tahun: TAHUN_UJI,
      periode: "B07",
      items: [{ rhkId: rhkBkn2?.id, indikatorKunci: "ind-1", deskripsi: "Sinkron ulang BKN", target: "2 Dok", eksternalId: raEksId }],
    }),
  });
  const rImpBd1 = await extFetch("/api/ekstensi/impor/bukti-dukung", {
    method: "POST",
    body: JSON.stringify({
      tahun: TAHUN_UJI,
      periode: "B07",
      items: [{ rhkId: rhkBkn2?.id, indikatorKunci: "ind-1", nama: "Bukti awal BKN", url: "drive.google.com/file/d/sinkron-1", eksternalId: bdEksId }],
    }),
  });
  const rImpBd2 = await extFetch("/api/ekstensi/impor/bukti-dukung", {
    method: "POST",
    body: JSON.stringify({
      tahun: TAHUN_UJI,
      periode: "B07",
      items: [{ rhkId: rhkBkn2?.id, indikatorKunci: "ind-1", nama: "Bukti ulang BKN", url: "drive.google.com/file/d/sinkron-1", eksternalId: bdEksId }],
    }),
  });
  cek(
    "Tahap 2: impor ekstensi rencana-aksi & bukti-dukung terdeduplikasi eksternal_id",
    rImpRa1.status === 200 &&
      rImpRa1.json?.ditambahkan === 1 &&
      rImpRa2.status === 200 &&
      rImpRa2.json?.diperbarui === 1 &&
      rImpRa2.json?.ditambahkan === 0 &&
      rImpBd1.status === 200 &&
      rImpBd1.json?.ditambahkan === 1 &&
      rImpBd2.status === 200 &&
      rImpBd2.json?.diperbarui === 1 &&
      rImpBd2.json?.ditambahkan === 0,
    `ra1=${JSON.stringify(rImpRa1.json)}, ra2=${JSON.stringify(rImpRa2.json)}, bd1=${JSON.stringify(rImpBd1.json)}, bd2=${JSON.stringify(rImpBd2.json)}`,
  );

  // 8. Semua halaman utama mengembalikan 200 untuk SKP OSDM maupun BKN
  const halamanChecks = [];
  for (const p of [
    `/rencana?rencana=${bkn2?.id}`,
    `/realisasi?rencana=${bkn2?.id}&periode=B07`,
    `/log?rencana=${bkn2?.id}`,
    `/pengaturan`,
    `/catat?rencana=${bkn2?.id}`,
    `/rencana?rencana=${bkn1?.id}`,
    `/realisasi?rencana=${bkn1?.id}&periode=TW2`,
  ]) {
    const res = await app(M.cookie, p);
    halamanChecks.push([p, res.status]);
  }
  cek(
    "Tahap 2: halaman /rencana, /realisasi, /log, /pengaturan, /catat mengembalikan 200 (OSDM & BKN)",
    halamanChecks.every(([, s]) => s === 200),
    halamanChecks.map(([p, s]) => `${p}=${s}`).join(", "),
  );

  // Tahap 4: toggle isKinerjaHarian, kolom trajectory rencana_aksi, dan ekspor arsip/CSV/ZIP BKN
  const rKhOff = await app(M.cookie, "/api/rencana-aksi", {
    method: "POST",
    body: JSON.stringify({
      rhkId: rhkBkn2?.id,
      indikatorKunci: "ind-1",
      periode: "B07",
      tahun: TAHUN_UJI,
      deskripsi: "Coba trajectory saat flag nonaktif",
      target: "100%",
      isTrajectory: true,
      targetAngka: 100,
      targetSatuan: "%",
    }),
  });
  const rKhOn = await app(M.cookie, "/api/rencana/kinerja-harian", {
    method: "PATCH",
    body: JSON.stringify({ rencanaId: bkn2?.id, aktif: true }),
  });
  const rRaKh = await app(M.cookie, "/api/rencana-aksi", {
    method: "POST",
    body: JSON.stringify({
      rhkId: rhkBkn2?.id,
      indikatorKunci: "ind-1",
      periode: "B07",
      tahun: TAHUN_UJI,
      deskripsi: "Rencana aksi trajectory BKN",
      target: "100%",
      isTrajectory: true,
      targetAngka: 100,
      targetSatuan: "%",
    }),
  });
  const rGetRaKh = await app(M.cookie, `/api/rencana-aksi?rhkId=${rhkBkn2?.id}&periode=B07&tahun=${TAHUN_UJI}`);
  const raKhCocok = (rGetRaKh.json?.items || []).find((x) => x.id === rRaKh.json?.id);
  cek(
    "Tahap 4: toggle isKinerjaHarian dan validasi kolom trajectory rencana_aksi",
    rKhOff.status === 400 &&
      rKhOn.status === 200 &&
      rKhOn.json?.isKinerjaHarian === "1" &&
      rRaKh.status === 200 &&
      raKhCocok?.isTrajectory === true &&
      raKhCocok?.targetAngka === 100 &&
      raKhCocok?.targetSatuan === "%",
    `off=${rKhOff.status}, on=${rKhOn.status}/${rKhOn.json?.isKinerjaHarian}, post=${rRaKh.status}, get=${JSON.stringify({ isTrajectory: raKhCocok?.isTrajectory, targetAngka: raKhCocok?.targetAngka, targetSatuan: raKhCocok?.targetSatuan })}`,
  );

  const rArsipJson = await app(M.cookie, `/api/arsip?tahun=${TAHUN_UJI}&rencanaId=${bkn2?.id}&format=json`);
  const rArsipPdfRes = await fetch(`${APP}/api/arsip?tahun=${TAHUN_UJI}&rencanaId=${bkn2?.id}&format=pdf`, {
    headers: { cookie: M.cookie },
  });
  const pdfHead = Buffer.from(await rArsipPdfRes.arrayBuffer()).subarray(0, 5).toString("ascii");
  const rArsipZipRes = await fetch(`${APP}/api/arsip?tahun=${TAHUN_UJI}&rencanaId=${bkn2?.id}&format=zip`, {
    headers: { cookie: M.cookie },
  });
  const zipBuf = Buffer.from(await rArsipZipRes.arrayBuffer());
  const adaLampiranCsvZip = zipBuf.indexOf(Buffer.from(`lampiran-ekinerja-bkn-${TAHUN_UJI}.csv`)) !== -1;
  const rEksporCsvRes = await fetch(`${APP}/api/log/ekspor?tahun=${TAHUN_UJI}&rencanaId=${bkn2?.id}`, {
    headers: { cookie: M.cookie },
  });
  const csvHeader = (await rEksporCsvRes.text()).replace(/^\uFEFF/, "").split(/\r?\n/)[0] || "";
  cek(
    "Tahap 4: arsip JSON/PDF/ZIP dan ekspor CSV memuat lampiran e-Kinerja BKN",
    rArsipJson.status === 200 &&
      Array.isArray(rArsipJson.json?.rencanaAksi) &&
      rArsipJson.json.rencanaAksi.length >= 1 &&
      Array.isArray(rArsipJson.json?.buktiDukung) &&
      rArsipJson.json.buktiDukung.length >= 1 &&
      rArsipJson.json?.realisasi?.some((x) => Boolean(x.sumber_data)) &&
      rArsipPdfRes.status === 200 &&
      pdfHead === "%PDF-" &&
      rArsipZipRes.status === 200 &&
      adaLampiranCsvZip &&
      rEksporCsvRes.status === 200 &&
      csvHeader.includes("Realisasi BKN"),
    `json=${rArsipJson.status}(ra=${rArsipJson.json?.rencanaAksi?.length},bd=${rArsipJson.json?.buktiDukung?.length}), pdf=${rArsipPdfRes.status}/${pdfHead}, zip=${rArsipZipRes.status}/${adaLampiranCsvZip}, csv=${rEksporCsvRes.status}/${csvHeader.includes("Realisasi BKN")}`,
  );

  // Bersihkan akun uji multi-portal agar tidak meninggalkan sisa
  await app(M.cookie, "/api/pengguna/hapus", { method: "POST", body: JSON.stringify({ konfirmasi: "HAPUS" }) });

  console.log(gagal ? `\n${gagal} pemeriksaan GAGAL` : "\nSemua pemeriksaan lulus");
  process.exit(gagal ? 1 : 0);
})().catch((e) => { console.error("Galat:", e); process.exit(1); });
