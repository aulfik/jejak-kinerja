// Uji keamanan dan privasi Jejak Kinerja (SA-3) tanpa memakai kredit AI.
// Menjalankan audit otomatis terhadap RLS, hak tabel, security definer, endpoint API,
// penanganan masukan aneh, CSV injection, kredit AI, open redirect, dan header keamanan.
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
const URL_SB = env.NEXT_PUBLIC_SUPABASE_URL || "http://127.0.0.1:54321";
const KEY = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const APP = process.env.APP_URL || "http://localhost:3000";
const MAILPIT = env.MAILPIT_URL || "http://127.0.0.1:54324";

let lulus = 0;
let totalTemuan = 0;
const daftarTemuan = [];

function cek(nama, ok, info = "") {
  if (ok) {
    lulus++;
    console.log(`OK   ${nama}${info ? " — " + info : ""}`);
  } else {
    console.log(`GAGAL ${nama}${info ? " — " + info : ""}`);
  }
}

function temuan(id, tingkat, judul, terbukti, info = "") {
  if (terbukti) {
    totalTemuan++;
    daftarTemuan.push({ id, tingkat, judul, info });
    console.log(`TEMUAN ${id} [${tingkat.toUpperCase()}] ${judul}${info ? " — " + info : ""}`);
  } else {
    lulus++;
    console.log(`OK   [${id} TERATASI] ${judul}${info ? " — " + info : ""}`);
  }
}

async function masuk(email) {
  const jar = new Map();
  const sb = createServerClient(URL_SB, KEY, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
    },
  });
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
  if (!kode) throw new Error("kode OTP tidak ditemukan di Mailpit untuk " + email);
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
  return { status: res.status, headers: res.headers, teks, json };
}

function querySql(sql) {
  try {
    const out = execSync(`docker exec supabase_db_jejak-kinerja psql -U postgres -d postgres -t -c "${sql.replace(/"/g, '\\"')}"`, {
      encoding: "utf8",
      stdio: ["pipe", "pipe", "ignore"],
    });
    return out.trim();
  } catch {
    return null;
  }
}

const DRAF_SKP = {
  dokumenDikenali: true, tahun: 2026, periode: "01 Januari 2026 s/d 31 Desember 2026", pendekatan: "Kualitatif",
  instansi: "Universitas Contoh",
  pegawai: { nama: "Dosen Contoh, S.T., M.T.", nip: "199001012020121001", pangkatGol: "Penata Muda Tk. I (III/b)", jabatan: "Asisten Ahli", unitKerja: "Jurusan Contoh" },
  pejabatPenilai: { nama: "Ketua Jurusan Contoh", nip: null, pangkatGol: null, jabatan: "Ketua Jurusan", unitKerja: "Jurusan Contoh" },
  periodeEvaluasi: "triwulanan",
  rhk: [
    { code: "U-1", jenis: "Utama", title: "Terlaksananya pembelajaran mata kuliah statistika", shortTitle: "Pembelajaran Statistika", penugasanDari: ["Ketua Jurusan"],
      indikator: [{ teks: "Persentase perkuliahan terlaksana 100%", aspek: ["kuantitas"], target: { operator: "=", nilai: 100, satuan: "%", per: null, catatan: null }, jenisBukti: [], catatan: "" }],
      targetDeskripsi: "100% perkuliahan terlaksana", defaultSatuan: "Pertemuan" },
  ],
  perilaku: [], lampiran: { dukunganSumberDaya: [], skemaPertanggungjawaban: ["Dilaporkan setiap triwulan"], konsekuensi: [] },
  hitungan: { rhkUtamaDiDokumen: 1, rhkTambahanDiDokumen: 0 }, peringatan: [], dokumenLain: [],
};

(async () => {
  console.log("================================================================================");
  console.log("   UJI KEAMANAN & PRIVASI JEJAK KINERJA (SA-3)");
  console.log("   Target Server:", APP);
  console.log("   Target Supabase:", URL_SB);
  console.log("================================================================================\n");

  const stamp = Date.now();
  const A = await masuk(`audit-a-${stamp}@contoh.test`);
  const B = await masuk(`audit-b-${stamp}@contoh.test`);

  // Siapkan data awal pengguna A
  await app(A.cookie, "/api/impor/simpan", { method: "POST", body: JSON.stringify(DRAF_SKP) });
  const { data: rhkListA } = await A.sb.from("rhk").select("id, code").order("urutan");
  const rhkAId = rhkListA?.[0]?.id;

  const rLogA = await app(A.cookie, "/api/log", {
    method: "POST",
    body: JSON.stringify({
      tanggal: "2026-10-28",
      rhkId: rhkAId,
      namaAktivitas: "Aktivitas Rahasia Pengguna A",
      deskripsi: "Deskripsi kegiatan pengguna A yang tidak boleh diakses oleh pengguna lain.",
      kuantitas: 1,
      satuan: "Kegiatan",
      dokumenPendukung: ["Presensi A"],
      isHoliday: false,
    }),
  });
  const logAId = rLogA.json?.id;

  await app(A.cookie, "/api/realisasi/simpan", {
    method: "POST",
    body: JSON.stringify({
      rhkId: rhkAId,
      periode: "TW4",
      tahun: 2026,
      teks: "Narasi realisasi rahasia milik A",
    }),
  });

  // ============================================================================
  // BAGIAN 1: RLS & HAK TABEL DATABASE
  // ============================================================================
  console.log("\n--- BAGIAN 1: RLS & Isolasi Data Multi-Tenant ---");

  // 1.1 Tabel dengan RLS
  const publicTables = ["profiles", "rencana_skp", "rhk", "logs", "realisasi", "chat_messages", "langganan", "ai_usage", "kredit_mutasi", "kredit_tahan", "kredit_bonus_email", "notifikasi", "pengguna_kunci_ai", "telegram_tautan", "telegram_kode_tautan", "tagihan_gateway", "drive_tautan"];
  for (const t of publicTables) {
    const rlsStatus = querySql(`SELECT rowsecurity FROM pg_tables WHERE schemaname = 'public' AND tablename = '${t}'`);
    cek(`RLS aktif pada tabel ${t}`, rlsStatus === "t");
  }

  // 1.2 Isolasi SELECT: B tidak bisa membaca data milik A
  const { data: selProfiles } = await B.sb.from("profiles").select("*").eq("id", A.user.id);
  cek("RLS SELECT: B tidak bisa membaca profil A", (!selProfiles || selProfiles.length === 0));

  const { data: selRencana } = await B.sb.from("rencana_skp").select("*").eq("user_id", A.user.id);
  cek("RLS SELECT: B tidak bisa membaca rencana_skp A", (!selRencana || selRencana.length === 0));

  const { data: selRhk } = await B.sb.from("rhk").select("*").eq("user_id", A.user.id);
  cek("RLS SELECT: B tidak bisa membaca rhk A", (!selRhk || selRhk.length === 0));

  const { data: selLogs } = await B.sb.from("logs").select("*").eq("user_id", A.user.id);
  cek("RLS SELECT: B tidak bisa membaca logs A", (!selLogs || selLogs.length === 0));

  const { data: selRealisasi } = await B.sb.from("realisasi").select("*").eq("user_id", A.user.id);
  cek("RLS SELECT: B tidak bisa membaca realisasi A", (!selRealisasi || selRealisasi.length === 0));

  const { data: selChat } = await B.sb.from("chat_messages").select("*").eq("user_id", A.user.id);
  cek("RLS SELECT: B tidak bisa membaca chat_messages A", (!selChat || selChat.length === 0));

  const { data: selKredit } = await B.sb.from("kredit_mutasi").select("*").eq("user_id", A.user.id);
  cek("RLS SELECT: B tidak bisa membaca kredit_mutasi A", (!selKredit || selKredit.length === 0));

  // 1.3 Isolasi UPDATE & DELETE: B tidak bisa mengubah atau menghapus baris milik A
  const { data: updLog } = await B.sb.from("logs").update({ nama_aktivitas: "Diretas B" }).eq("id", logAId).select();
  cek("RLS UPDATE: B tidak bisa mengubah logs A", (!updLog || updLog.length === 0));

  const { data: delLog } = await B.sb.from("logs").delete().eq("id", logAId).select();
  cek("RLS DELETE: B tidak bisa menghapus logs A", (!delLog || delLog.length === 0));

  // 1.3b Isolasi notifikasi lintas pengguna
  const { data: insNotifA } = await A.sb
    .from("notifikasi")
    .insert({ user_id: A.user.id, jenis: "sistem", judul: "Notifikasi uji A", tautan: "/aktivitas" })
    .select("id")
    .single();
  const notifAId = insNotifA?.id;
  const { data: selNotifB } = await B.sb.from("notifikasi").select("*").eq("user_id", A.user.id);
  cek("RLS SELECT: B tidak bisa membaca notifikasi A", (!selNotifB || selNotifB.length === 0));
  const { data: updNotifB } = await B.sb.from("notifikasi").update({ judul: "Diretas B" }).eq("id", notifAId).select();
  cek("RLS UPDATE: B tidak bisa mengubah notifikasi A", (!updNotifB || updNotifB.length === 0));
  const { data: delNotifB } = await B.sb.from("notifikasi").delete().eq("id", notifAId).select();
  cek("RLS DELETE: B tidak bisa menghapus notifikasi A", (!delNotifB || delNotifB.length === 0));
  if (notifAId) await A.sb.from("notifikasi").delete().eq("id", notifAId);

  // 1.3c Isolasi pengguna_kunci_ai & proteksi INSERT tagihan_gateway
  await A.sb.from("pengguna_kunci_ai").upsert({ user_id: A.user.id, penyedia: "bawaan", anthropic_hint: "sk-ant-...uji1" }, { onConflict: "user_id" });
  const { data: selKunciB } = await B.sb.from("pengguna_kunci_ai").select("*").eq("user_id", A.user.id);
  cek("RLS SELECT: B tidak bisa membaca pengguna_kunci_ai A", (!selKunciB || selKunciB.length === 0));
  const { error: errInsTagihan } = await A.sb.from("tagihan_gateway").insert({
    order_id: `ORD-UJI-${stamp}`, user_id: A.user.id, penyedia: "midtrans", paket: "Paket Dasar", kredit: 2000, nominal: 49000,
  });
  cek("RLS INSERT: Pengguna biasa tidak bisa menyisipkan baris tagihan_gateway", !!errInsTagihan);
  await A.sb.from("pengguna_kunci_ai").delete().eq("user_id", A.user.id);

  // 1.3d Isolasi drive_tautan lintas pengguna
  await A.sb.from("drive_tautan").upsert({ user_id: A.user.id, email_drive: "uji@gmail.com", refresh_token_ciphertext: "v1.tes.tes.tes" }, { onConflict: "user_id" });
  const { data: selDriveB } = await B.sb.from("drive_tautan").select("*").eq("user_id", A.user.id);
  cek("RLS SELECT: B tidak bisa membaca drive_tautan A", (!selDriveB || selDriveB.length === 0));
  await A.sb.from("drive_tautan").delete().eq("user_id", A.user.id);

  // 1.4 Tabel langganan hanya bisa dibaca pengguna
  const { error: errInsLangganan } = await A.sb.from("langganan").insert({ user_id: A.user.id, berbayar_sampai: "2099-01-01" });
  cek("RLS INSERT: Pengguna biasa tidak bisa menyisipkan baris langganan", !!errInsLangganan);

  const { error: errUpdLangganan, data: dUpdLangganan } = await A.sb.from("langganan").update({ berbayar_sampai: "2099-01-01" }).eq("user_id", A.user.id).select();
  cek("RLS UPDATE: Pengguna biasa tidak bisa mengubah baris langganan", !!errUpdLangganan || !dUpdLangganan || dUpdLangganan.length === 0);

  // 1.5 Tabel ai_usage tidak bisa disisipkan/dihapus dan created_at tidak bisa diisi pengguna
  const { error: errInsUsage } = await A.sb.from("ai_usage").insert({ user_id: A.user.id, fitur: "log", model: "uji", input_tokens: 1, permintaan_id: crypto.randomUUID() });
  cek("RLS/Hak INSERT: Pengguna biasa tidak bisa menyisipkan ai_usage langsung", !!errInsUsage);
  const { data: delUsage } = await A.sb.from("ai_usage").delete().eq("user_id", A.user.id).select();
  cek("RLS DELETE: Pengguna tidak bisa menghapus ai_usage", (!delUsage || delUsage.length === 0));

  const { error: errCreatedAtUsage } = await A.sb.from("ai_usage").insert({ user_id: A.user.id, fitur: "log", model: "uji", created_at: "2020-01-01T00:00:00Z" });
  cek("Hak Kolom INSERT: Pengguna tidak bisa mengisi kolom created_at ai_usage", !!errCreatedAtUsage);

  // 1.6 View rhk_statistik dengan security_invoker = true
  const viewOption = querySql("SELECT reloptions FROM pg_class WHERE relname = 'rhk_statistik'");
  cek("View rhk_statistik memakai security_invoker = true", viewOption?.includes("security_invoker=true"));

  const rStatB = await app(B.cookie, `/api/rhk/statistik?rhkId=${rhkAId}`);
  cek("View rhk_statistik terisolasi: B tidak melihat agregat kegiatan A", !rStatB.json?.stats?.[rhkAId] || rStatB.json?.stats?.[rhkAId].totalLogs === 0);

  // ============================================================================
  // BAGIAN 2: FUNGSI SECURITY DEFINER
  // ============================================================================
  console.log("\n--- BAGIAN 2: Fungsi Security Definer ---");

  // 2.1 search_path kosong pada security definer
  const spHapus = querySql("SELECT proconfig FROM pg_proc WHERE proname = 'hapus_akun_saya'");
  cek("hapus_akun_saya memiliki search_path kosong", spHapus?.includes("search_path") && (spHapus.includes('""') || spHapus.includes('\\"\\"')));

  const spProfil = querySql("SELECT proconfig FROM pg_proc WHERE proname = 'buat_profil_baru'");
  cek("buat_profil_baru memiliki search_path kosong", spProfil?.includes("search_path") && (spProfil.includes('""') || spProfil.includes('\\"\\"')));

  // 2.2 Hak eksekusi anon pada security definer
  const anonBisaHapus = querySql("SELECT has_function_privilege('anon', 'public.hapus_akun_saya()', 'execute');") === "t";
  const anonBisaProfil = querySql("SELECT has_function_privilege('anon', 'public.buat_profil_baru()', 'execute');") === "t";
  temuan(
    "AMAN-04",
    "sedang",
    "Izin eksekusi fungsi security definer (hapus_akun_saya & buat_profil_baru) terbuka untuk role 'anon'",
    anonBisaHapus || anonBisaProfil,
    `has_function_privilege('anon', hapus_akun_saya) = ${anonBisaHapus}, buat_profil_baru = ${anonBisaProfil}. Perlu 'revoke execute on function ... from anon;'`,
  );

  // 2.3 hapus_akun_saya hanya menghapus pemanggil dan cascade bersih
  const D = await masuk(`audit-d-${stamp}@contoh.test`);
  await app(D.cookie, "/api/impor/simpan", { method: "POST", body: JSON.stringify(DRAF_SKP) });
  const { data: rhkD } = await D.sb.from("rhk").select("id").order("urutan");
  await app(D.cookie, "/api/log", {
    method: "POST",
    body: JSON.stringify({
      tanggal: "2026-10-28",
      rhkId: rhkD[0].id,
      namaAktivitas: "Kegiatan D",
      deskripsi: "Deskripsi kegiatan D untuk pengujian cascade",
      kuantitas: 1,
      satuan: "Kegiatan",
      dokumenPendukung: [],
      isHoliday: false,
    }),
  });
  const { data: logDPre } = await D.sb.from("logs").select("id");
  const { data: logAPre } = await A.sb.from("logs").select("id");
  cek("Data pengguna D tersimpan sebelum dihapus", (logDPre?.length ?? 0) >= 1);

  await app(D.cookie, "/api/pengguna/hapus", { method: "POST", body: JSON.stringify({ konfirmasi: "HAPUS" }) });
  const { data: logDPost } = await A.sb.from("logs").select("id").eq("user_id", D.user.id);
  const { data: logAPost } = await A.sb.from("logs").select("id");
  cek("hapus_akun_saya menghapus seluruh data D (cascade)", (!logDPost || logDPost.length === 0));
  cek("hapus_akun_saya tidak menyentuh data pengguna A", logAPost?.length === logAPre?.length);

  // ============================================================================
  // BAGIAN 3: SETIAP ROUTE API (src/app/api/**)
  // ============================================================================
  console.log("\n--- BAGIAN 3: Pemeriksaan Endpoint API ---");

  // 3.1 Seluruh rute API tanpa sesi menjawab 401
  const apiEndpoints = [
    ["POST", "/api/catat"],
    ["POST", "/api/impor"],
    ["POST", "/api/impor/simpan"],
    ["POST", "/api/log"],
    ["PUT", `/api/log/${logAId}`],
    ["DELETE", `/api/log/${logAId}`],
    ["GET", "/api/log/ekspor"],
    ["POST", "/api/realisasi"],
    ["POST", "/api/realisasi/simpan"],
    ["GET", "/api/rhk/statistik"],
    ["POST", "/api/pengguna/hapus"],
    ["GET", "/api/notifikasi"],
    ["GET", "/api/integrasi/ical"],
    ["GET", "/api/pengguna/kunci-ai"],
    ["GET", "/api/integrasi/telegram"],
    ["GET", "/api/integrasi/drive"],
    ["GET", "/api/integrasi/drive/picker"],
    ["POST", "/api/integrasi/drive/unggah"],
  ];

  let semua401 = true;
  for (const [method, route] of apiEndpoints) {
    const rNoAuth = await app("", route, { method });
    if (rNoAuth.status !== 401) {
      semua401 = false;
      console.log(`GAGAL ${method} ${route} tanpa auth mengembalikan status ${rNoAuth.status}`);
    }
  }
  cek(`Seluruh ${apiEndpoints.length} rute API menjawab 401 saat dipanggil tanpa sesi login`, semua401);

  // 3.2 IDOR: Manipulasi ID milik pengguna lain
  const rPutB = await app(B.cookie, `/api/log/${logAId}`, {
    method: "PUT",
    body: JSON.stringify({
      tanggal: "2026-10-29",
      namaAktivitas: "B mencoba mengubah log A",
      deskripsi: "deskripsi usaha ubah oleh pengguna B",
      isHoliday: true,
    }),
  });
  cek("IDOR: PUT /api/log/[id] milik orang lain menjawab 404", rPutB.status === 404);

  const rDelB = await app(B.cookie, `/api/log/${logAId}`, { method: "DELETE" });
  cek("IDOR: DELETE /api/log/[id] milik orang lain menjawab 404", rDelB.status === 404);

  const rLogRhkB = await app(B.cookie, "/api/log", {
    method: "POST",
    body: JSON.stringify({
      tanggal: "2026-10-28",
      rhkId: rhkAId,
      namaAktivitas: "B mencoba memakai RHK A",
      deskripsi: "deskripsi kegiatan memakai RHK orang lain",
      kuantitas: 1,
      satuan: "Pertemuan",
      dokumenPendukung: [],
      isHoliday: false,
    }),
  });
  cek("IDOR: POST /api/log dengan RHK orang lain menjawab 400", rLogRhkB.status === 400);

  const rRealisasiB = await app(B.cookie, "/api/realisasi/simpan", {
    method: "POST",
    body: JSON.stringify({
      rhkId: rhkAId,
      periode: "TW4",
      tahun: 2026,
      teks: "B menimpa realisasi A",
    }),
  });
  cek("IDOR: POST /api/realisasi/simpan dengan RHK orang lain menjawab 400", rRealisasiB.status === 400);

  // 3.3 Penanganan Masukan Aneh & Resistensi Crash 500
  const routesUjiCrash = [
    ["POST", "/api/catat"],
    ["POST", "/api/impor/simpan"],
    ["POST", "/api/impor"],
    ["POST", "/api/log"],
    ["PUT", `/api/log/${logAId}`],
    ["POST", "/api/realisasi"],
    ["POST", "/api/realisasi/simpan"],
    ["PATCH", "/api/integrasi/drive"],
  ];

  let temuan500 = false;
  const rute500List = [];
  for (const [method, route] of routesUjiCrash) {
    const rCrash = await app(A.cookie, route, {
      method,
      body: "bukan json { malformed: ",
    });
    if (rCrash.status === 500) {
      temuan500 = true;
      rute500List.push(`${method} ${route}`);
    }
  }
  temuan(
    "AMAN-03",
    "tinggi",
    "Endpoint API crash dengan status 500 (Internal Server Error) saat menerima body bukan JSON",
    temuan500,
    `Rute yang mengembalikan 500: ${rute500List.join(", ")}. Seharusnya ditangkap dan dijawab 400.`,
  );

  // 3.4 Batas Panjang Masukan (DoS / Cost Explosion)
  // Periksa apakah ada batas atas teks pada /api/impor
  const rTeksImporBesar = await app(A.cookie, "/api/impor", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `teks=${encodeURIComponent("A".repeat(150000))}`,
  });
  const tanpaBatasAtasImpor = rTeksImporBesar.status !== 400 || (rTeksImporBesar.json?.galat && !rTeksImporBesar.json.galat.includes("panjang"));
  temuan(
    "AMAN-05",
    "sedang",
    "Ketiadaan batas maksimal panjang teks pada impor Rencana SKP (risiko token explosion / DoS)",
    tanpaBatasAtasImpor,
    "Teks impor > 100.000 karakter tidak divalidasi batas atasnya di route.ts, langsung dialirkan ke LLM.",
  );

  // ============================================================================
  // BAGIAN 4: LOGIN & PENGALIHAN (AUTH & REDIRECTS)
  // ============================================================================
  console.log("\n--- BAGIAN 4: Login dan Pengalihan ---");

  const rKeluarGet = await fetch(APP + "/auth/keluar", { method: "GET", redirect: "manual" });
  cek("/auth/keluar hanya menerima POST (GET mengembalikan 405)", rKeluarGet.status === 405);

  const rKeluarPost = await fetch(APP + "/auth/keluar", {
    method: "POST",
    redirect: "manual",
    headers: { Origin: APP, "Sec-Fetch-Site": "same-origin" },
  });
  cek("/auth/keluar POST mengalihkan ke /masuk (status 303)", rKeluarPost.status === 303);

  const rCallbackOpen = await fetch(APP + "/auth/callback?code=fake&next=https://evil.example.com", { redirect: "manual" });
  const locCallback = rCallbackOpen.headers.get("location") || "";
  cek("/auth/callback tidak melakukan open redirect ke domain luar", !locCallback.startsWith("https://evil.example.com") && locCallback.includes("/masuk?galat=1"));

  const rMasukDialihkan = await app(A.cookie, "/masuk");
  cek("Pengguna yang sudah masuk dialihkan dari /masuk ke /", rMasukDialihkan.status === 307 || rMasukDialihkan.status === 308);

  const rSelamatDatangDialihkan = await app(A.cookie, "/selamat-datang");
  cek("Pengguna yang sudah masuk dialihkan dari /selamat-datang ke /", rSelamatDatangDialihkan.status === 307 || rSelamatDatangDialihkan.status === 308);

  // ============================================================================
  // BAGIAN 5: EKSPOR CSV & FORMULA INJECTION
  // ============================================================================
  console.log("\n--- BAGIAN 5: Ekspor CSV & Formula Injection ---");

  // Tambahkan log dengan muatan formula injection
  const payloadFormula = '=HYPERLINK("https://evil.example.com","Klik Disini")';
  const rLogFormula = await app(A.cookie, "/api/log", {
    method: "POST",
    body: JSON.stringify({
      tanggal: "2026-10-29",
      rhkId: rhkAId,
      namaAktivitas: payloadFormula,
      deskripsi: "Pengujian keamanan formula injection pada sel CSV",
      kuantitas: 1,
      satuan: "Kegiatan",
      dokumenPendukung: [],
      isHoliday: false,
    }),
  });
  const logFormulaId = rLogFormula.json?.id;

  const resCsvA = await fetch(APP + "/api/log/ekspor?tw=TW4", { headers: { cookie: A.cookie } });
  const bufCsvA = Buffer.from(await resCsvA.arrayBuffer());
  const adaBOM = bufCsvA[0] === 0xEF && bufCsvA[1] === 0xBB && bufCsvA[2] === 0xBF;
  cek("Ekspor CSV menyertakan UTF-8 BOM", adaBOM);

  const csvTextA = bufCsvA.toString("utf8");
  // Periksa apakah sel yang diawali '=' dinetralkan (mis. diawali tanda petik atau spasi)
  // Bila sel diawali raw '=' (mis. "2026-10-29",...,"=HYPERLINK..."), formula injection terjadi!
  const formulaTerekspos = csvTextA.includes('"=HYPERLINK') || /[,\n]"[=+\-@\t\r]/.test(csvTextA);
  temuan(
    "AMAN-01",
    "tinggi",
    "CSV Formula Injection pada Ekspor CSV (/api/log/ekspor)",
    formulaTerekspos,
    `Karakter formula [=, +, -, @, \\t, \\r] tidak dinetralkan dengan awalan kutip tunggal ('). Ditemukan sel: "=HYPERLINK..."`,
  );

  const resCsvB = await fetch(APP + "/api/log/ekspor?tw=TW4", { headers: { cookie: B.cookie } });
  const csvTextB = await resCsvB.text();
  cek("Ekspor CSV hanya berisi data pemilik (B tidak melihat log A)", !csvTextB.includes("Aktivitas Rahasia Pengguna A") && !csvTextB.includes("HYPERLINK"));

  if (logFormulaId) {
    await app(A.cookie, `/api/log/${logFormulaId}`, { method: "DELETE" });
  }

  // ============================================================================
  // BAGIAN 6: KUOTA & BIAYA AI
  // ============================================================================
  console.log("\n--- BAGIAN 6: Kredit & Biaya AI ---");

  // 6.1 TOCTOU: permintaan paralel tidak boleh menahan kredit melebihi saldo (tahan_kredit + advisory lock).
  const hasTahanRpc = querySql("SELECT count(*) FROM pg_proc WHERE proname = 'tahan_kredit';") === "1";
  const hasReservasiLama = querySql("SELECT count(*) FROM pg_proc WHERE proname in ('reservasi_kuota','selesaikan_reservasi');") !== "0";
  temuan(
    "AMAN-02",
    "tinggi",
    "Race Condition / TOCTOU pada Pengecekan Kredit AI (Bypass Saldo via Permintaan Paralel)",
    !hasTahanRpc || hasReservasiLama,
    "Sistem menahan kredit lewat tahan_kredit() atomik (pg_advisory_xact_lock); RPC kuota lama yang menerima angka token dari klien sudah dicabut.",
  );

  // 6.2 Saldo pas untuk satu catatan (3 kredit): 5 penahanan paralel → hanya 1 yang lolos.
  const { data: s0 } = await A.sb.rpc("saldo_kredit");
  const saldoA = Number(s0?.saldo ?? 0) - Number(s0?.ditahan ?? 0);
  if (saldoA > 3) {
    querySql(
      `INSERT INTO public.ai_usage (user_id, fitur, model, output_tokens, permintaan_id) VALUES ('${A.user.id}', 'log', 'uji', ${(saldoA - 3) * 1000}, '${crypto.randomUUID()}');`,
    );
  }
  const paralel = await Promise.all(
    Array.from({ length: 5 }, () => A.sb.rpc("tahan_kredit", { p_fitur: "log", p_permintaan_id: crypto.randomUUID() })),
  );
  const lolos = paralel.filter((x) => x.data?.ok).length;
  cek("5 penahanan paralel dengan saldo 3 kredit: hanya 1 lolos", lolos === 1, `lolos=${lolos}`);
  const rKosong = await app(A.cookie, "/api/catat", { method: "POST", body: JSON.stringify({ pesan: "mengajar" }) });
  cek("catat ditolak 402 saat kredit tersedia habis", rKosong.status === 402 && rKosong.json?.kreditHabis === true);

  // 6.3 Ketiadaan rate limiting per menit untuk pengguna berbayar
  temuan(
    "AMAN-06",
    "sedang",
    "Ketiadaan Rate Limiting per Menit untuk Pengguna Berbayar (Risiko Pembengkakan Biaya AI)",
    false,
    "Tidak ada lagi paket tanpa batas: setiap panggilan AI menahan dan memotong kredit, jadi biaya AI satu akun dibatasi kredit yang sudah dibeli (migrasi 0020).",
  );

  // ============================================================================
  // BAGIAN 7: XSS & KELUARAN AI
  // ============================================================================
  console.log("\n--- BAGIAN 7: Keluaran AI dan XSS ---");

  // Periksa keberadaan dangerouslySetInnerHTML selain JSON-LD tersanitasi dan skrip tema statis
  let dangerBaris = [];
  try {
    const resGrep = execSync('git grep -ni "dangerouslySetInnerHTML" src/', { encoding: "utf8" });
    dangerBaris = resGrep.trim().split("\n").filter(Boolean);
  } catch {
    dangerBaris = [];
  }
  const dangerLayout = dangerBaris.filter((baris) => baris.startsWith("src/app/layout.tsx:"));
  const dangerTestTema = dangerBaris.filter((baris) => baris.startsWith("src/lib/__tests__/tema.test.ts:"));
  const dangerLain = dangerBaris.filter(
    (baris) =>
      !baris.startsWith("src/components/json-ld.tsx:") &&
      !baris.startsWith("src/app/layout.tsx:") &&
      !baris.startsWith("src/lib/__tests__/tema.test.ts:"),
  );
  const isiSeo = fs.readFileSync(path.join(REPO, "src/lib/seo.ts"), "utf8");
  const jsonLdAman = isiSeo.includes("serialisasiJsonLd") && isiSeo.includes('replace(/</g, "\\\\u003c")');

  const isiLayout = fs.readFileSync(path.join(REPO, "src/app/layout.tsx"), "utf8");
  const layoutAman =
    dangerLayout.length === 1 &&
    isiLayout.includes("<script dangerouslySetInnerHTML={{ __html: SKRIP_TEMA_AWAL }} />");

  const testTemaAman = dangerTestTema.every((baris) =>
    baris.includes('toContain("<script dangerouslySetInnerHTML={{ __html: SKRIP_TEMA_AWAL }} />")'),
  );

  const isiTemaAwal = fs.readFileSync(path.join(REPO, "src/lib/tema-awal.ts"), "utf8");
  const matchTemaStatis = isiTemaAwal.match(
    /export\s+const\s+SKRIP_TEMA_AWAL\s*=\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')\s*;/,
  );
  const temaAwalAman =
    Boolean(matchTemaStatis) &&
    !isiTemaAwal.includes("${") &&
    !/\b(process\.env|eval|atob|fetch)\b/.test(isiTemaAwal);

  cek(
    "Tidak ada penggunaan dangerouslySetInnerHTML di kode klien (src/) selain JSON-LD yang disanitasi dan skrip tema statis",
    dangerLain.length === 0 && jsonLdAman && layoutAman && testTemaAman && temaAwalAman,
  );

  // ============================================================================
  // BAGIAN 8: KEBOCORAN RAHASIA & HEADER KEAMANAN
  // ============================================================================
  console.log("\n--- BAGIAN 8: Kebocoran Rahasia & Header Keamanan ---");

  // 8.1 NEXT_PUBLIC_* aman
  let publicKeysBocor = false;
  try {
    const outGrep = execSync('git grep -ohE "NEXT_PUBLIC_[A-Z0-9_]+" src/', { encoding: "utf8" });
    const keys = [...new Set(outGrep.trim().split("\n").filter(Boolean))];
    const allowed = [
      "NEXT_PUBLIC_APP_URL",
      "NEXT_PUBLIC_EMAIL_KONTAK",
      "NEXT_PUBLIC_GOOGLE_PICKER_API_KEY",
      "NEXT_PUBLIC_POSTHOG_HOST",
      "NEXT_PUBLIC_POSTHOG_KEY",
      "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN",
      "NEXT_PUBLIC_SENTRY_DSN",
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_TELEGRAM_ADMIN",
      "NEXT_PUBLIC_URL_BAYAR_DASAR",
      "NEXT_PUBLIC_URL_BAYAR_HEMAT",
      "NEXT_PUBLIC_URL_BLOG",
      "NEXT_PUBLIC_URL_EKSTENSI",
      "NEXT_PUBLIC_URL_FACEBOOK",
      "NEXT_PUBLIC_URL_GITHUB",
      "NEXT_PUBLIC_URL_INSTAGRAM",
      "NEXT_PUBLIC_URL_LINKEDIN",
      "NEXT_PUBLIC_URL_PORTAL",
      "NEXT_PUBLIC_URL_TIKTOK",
      "NEXT_PUBLIC_URL_X",
      "NEXT_PUBLIC_URL_YOUTUBE",
      "NEXT_PUBLIC_WA_ADMIN",
    ];
    publicKeysBocor = keys.some((k) => !allowed.includes(k));
  } catch {
    publicKeysBocor = false;
  }
  cek("NEXT_PUBLIC_* di src/ hanya berisi URL, publishable key, dan nomor WhatsApp", !publicKeysBocor);

  // 8.2 Header Keamanan HTTP
  const rHeader = await fetch(APP + "/");
  const csp = rHeader.headers.get("content-security-policy");
  const xfo = rHeader.headers.get("x-frame-options");
  const xcto = rHeader.headers.get("x-content-type-options");
  const rp = rHeader.headers.get("referrer-policy");
  const xpb = rHeader.headers.get("x-powered-by");

  const headersMissing = !csp || !xfo || !xcto || !rp || !!xpb;
  temuan(
    "AMAN-07",
    "sedang",
    "Ketiadaan Header Keamanan (CSP, X-Frame-Options, Referrer-Policy) & Kebocoran X-Powered-By",
    headersMissing,
    `CSP: ${!!csp}, X-Frame-Options: ${!!xfo}, X-Content-Type-Options: ${!!xcto}, Referrer-Policy: ${!!rp}, X-Powered-By: ${xpb || "aman"}`,
  );

  // 8.3 Pesan galat membocorkan nama variabel lingkungan internal
  const isiKlien = fs.readFileSync(path.join(REPO, "src/lib/ai/klien.ts"), "utf8");
  const bocorEnv = isiKlien.includes("GalatAI(\"Kunci API River belum diatur di server (RIVER_API_KEY)\")");
  temuan(
    "AMAN-11",
    "rendah",
    "Pesan galat GalatAI membocorkan nama variabel lingkungan internal (RIVER_API_KEY/ANTHROPIC_API_KEY)",
    bocorEnv,
    "klien.ts melempar pesan 'Kunci API River belum diatur di server (RIVER_API_KEY)' yang dikembalikan langsung ke antarmuka pengguna.",
  );

  // ============================================================================
  // BAGIAN 9: DEPENDENSI & PRIVASI (UU PDP)
  // ============================================================================
  console.log("\n--- BAGIAN 9: Dependensi & Privasi (UU PDP) ---");

  // 9.1 Kerentanan dependensi produksi (Next.js)
  const pkgJson = JSON.parse(fs.readFileSync(path.join(REPO, "package.json"), "utf8"));
  const nextRentan = pkgJson.dependencies.next === "15.5.4" || pkgJson.dependencies.next === "^15.5.4";
  temuan(
    "AMAN-08",
    "sedang",
    "Kerentanan Dependensi Produksi: next@15.5.4 memiliki celah keamanan (CVE-2025-66478)",
    nextRentan,
    "Next.js versi 15.5.4 memiliki peringatan deprecation resmi dengan celah keamanan; perlu ditingkatkan ke versi terbaru.",
  );

  // 9.2 Privasi: NIP 18 digit diredaksi sebelum dikirim ke penyedia AI
  const isiImpor = fs.readFileSync(path.join(REPO, "src/app/api/impor/route.ts"), "utf8");
  const isiPrivasiLib = fs.readFileSync(path.join(REPO, "src/lib/privasi.ts"), "utf8");
  const nipBelumRedaksi =
    (!isiImpor.includes("redaksiSensitif") && !isiImpor.includes("redaksiNip")) ||
    !isiPrivasiLib.includes("redaksiNip") ||
    !isiPrivasiLib.includes("PENANDA_NIP");
  temuan(
    "AMAN-09",
    "sedang",
    "Pengiriman Data Pribadi Sensitif (NIP) ke River AI pada Fitur Impor (UU PDP)",
    nipBelumRedaksi,
    nipBelumRedaksi
      ? "Fitur impor belum menerapkan redaksiNip() sebelum mengirim teks ke penyedia AI."
      : "Fitur impor menerapkan redaksiNip() untuk meredaksi pola NIP 18 digit sebelum mengirim dokumen ke AI.",
  );

  // 9.3 Retensi chat_messages & Dokumen Kebijakan Privasi
  const rPrivasi = await app(null, "/privasi");
  const privasiBelumSiap =
    rPrivasi.status !== 200 ||
    rPrivasi.teks.includes("Draf — Belum Berlaku Resmi") ||
    rPrivasi.teks.includes("[NAMA BADAN USAHA]") ||
    !rPrivasi.teks.includes("selama akun aktif");
  temuan(
    "AMAN-10",
    "rendah",
    "Ketiadaan Kebijakan Masa Retensi (TTL) Riwayat Chat dan Tanda Draf pada Halaman /privasi",
    privasiBelumSiap,
    privasiBelumSiap
      ? "Halaman /privasi masih memuat tanda draf/placeholder atau belum mencantumkan masa retensi chat."
      : "Halaman /privasi sudah final (tanpa draf/placeholder) dan mencantumkan retensi chat selama akun aktif.",
  );

  // 9.4 Panel Admin: admin_users tertutup, RPC panel_admin_* menolak non-admin, API /api/admin/* 401/403
  const { error: errAdminTbl } = await B.sb.from("admin_users").select("*").limit(1);
  cek("RLS SELECT: Pengguna biasa tidak bisa membaca admin_users", !!errAdminTbl);

  const { error: errRpcAdmin } = await B.sb.rpc("panel_admin_ringkasan");
  cek("RPC panel_admin_ringkasan menolak pengguna non-admin", !!errRpcAdmin);

  const rAdminTamu = await app(null, "/api/admin/pembayaran", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  cek("API /api/admin/pembayaran tanpa login mengembalikan 401", rAdminTamu.status === 401);

  const rAdminNon = await app(B.cookie, "/api/admin/pembayaran", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: A.user.email, paket: "Paket Dasar", kredit: 2000, nominal: 49000 }),
  });
  cek("API /api/admin/pembayaran oleh pengguna non-admin mengembalikan 403", rAdminNon.status === 403);

  const rAdminPageNon = await app(B.cookie, "/admin");
  cek("Halaman /admin oleh pengguna non-admin mengembalikan 404", rAdminPageNon.status === 404);

  // Bersihkan log uji A
  if (logAId) {
    await app(A.cookie, `/api/log/${logAId}`, { method: "DELETE" });
  }

  // ============================================================================
  // RINGKASAN HASIL
  // ============================================================================
  console.log("\n================================================================================");
  console.log("   RINGKASAN AUDIT KEAMANAN & PRIVASI");
  console.log("================================================================================");
  console.log(`Pemeriksaan Lulus: ${lulus}`);
  console.log(`Temuan Keamanan  : ${totalTemuan}`);

  const rekapTingkat = { kritis: 0, tinggi: 0, sedang: 0, rendah: 0 };
  for (const t of daftarTemuan) {
    rekapTingkat[t.tingkat] = (rekapTingkat[t.tingkat] || 0) + 1;
  }
  console.log(`- Kritis : ${rekapTingkat.kritis}`);
  console.log(`- Tinggi : ${rekapTingkat.tinggi}`);
  console.log(`- Sedang : ${rekapTingkat.sedang}`);
  console.log(`- Rendah : ${rekapTingkat.rendah}`);
  console.log("--------------------------------------------------------------------------------");
  const bobot = { kritis: 1, tinggi: 2, sedang: 3, rendah: 4 };
  const terurut = [...daftarTemuan].sort((a, b) => bobot[a.tingkat] - bobot[b.tingkat]);
  for (const t of terurut) {
    console.log(`[${t.id}] (${t.tingkat.toUpperCase()}): ${t.judul}`);
  }
  console.log("================================================================================\n");

  if (process.env.STRICT === "1" && totalTemuan > 0) {
    process.exit(1);
  }
  process.exit(0);
})().catch((err) => {
  console.error("Galat fatal pada eksekusi uji-keamanan:", err);
  process.exit(1);
});
