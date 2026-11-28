// Popup ekstensi: login OTP, status paket kredit, sinkronkan, keluar.
const $ = (id) => document.getElementById(id);
const kirim = (pesan) => chrome.runtime.sendMessage(pesan);

function pesan(teks) {
  $("pesan").textContent = teks || "";
}

function tampil(layar) {
  $("layar-masuk").hidden = layar !== "masuk";
  $("layar-utama").hidden = layar !== "utama";
}

async function muatRingkasan(paksa) {
  const kotak = $("ringkasan");
  kotak.textContent = "Memuat…";
  const r = await kirim({ aksi: "data", paksa });
  if (r.ok) {
    const d = r.data;
    const sudah = d.logs.filter((l) => l.diinputPortalAt).length;
    kotak.textContent = `Saldo ${Number(d.pengguna.saldo ?? 0).toLocaleString("id-ID")} kredit. ${d.tw} ${d.tahun}: ${d.logs.length} log (${sudah} sudah di portal), ${d.realisasi.length} realisasi tersimpan.`;
    return;
  }
  if (r.status === 401) return mulai();
  if (r.status === 402) {
    kotak.textContent = "Ekstensi untuk akun yang sudah membeli paket kredit. Anda tetap bisa memakai Salin Berurutan di halaman Log Jejak Kinerja.";
    return;
  }
  kotak.textContent = r.data?.galat || "Gagal memuat data.";
}

async function mulai() {
  pesan("");
  const s = await kirim({ aksi: "status" });
  if (!s.masuk) {
    tampil("masuk");
    $("form-email").hidden = false;
    $("form-kode").hidden = true;
    return;
  }
  tampil("utama");
  $("email-aktif").textContent = s.email || "-";
  await muatRingkasan(false);
}

$("form-email").addEventListener("submit", async (e) => {
  e.preventDefault();
  pesan("");
  $("tombol-kirim").disabled = true;
  const r = await kirim({ aksi: "kirimKode", email: $("email").value });
  $("tombol-kirim").disabled = false;
  if (!r.ok) return pesan(r.galat);
  $("form-email").hidden = true;
  $("form-kode").hidden = false;
  $("info-kode").textContent = `Kode dikirim ke ${$("email").value}.`;
  $("kode").focus();
});

$("form-kode").addEventListener("submit", async (e) => {
  e.preventDefault();
  pesan("");
  $("tombol-masuk").disabled = true;
  const r = await kirim({ aksi: "verifikasi", email: $("email").value, kode: $("kode").value });
  $("tombol-masuk").disabled = false;
  if (!r.ok) return pesan(r.galat);
  $("kode").value = "";
  await mulai();
});

$("tombol-ganti-email").addEventListener("click", () => {
  $("form-email").hidden = false;
  $("form-kode").hidden = true;
});
$("tombol-google").addEventListener("click", async () => {
  pesan("");
  $("tombol-google").disabled = true;
  const r = await kirim({ aksi: "masukGoogle" });
  $("tombol-google").disabled = false;
  if (!r.ok) return pesan(r.galat);
  await mulai();
});
$("tombol-sinkron").addEventListener("click", () => muatRingkasan(true));
$("tombol-app").addEventListener("click", () => kirim({ aksi: "bukaApp", jalur: "/log" }));
$("tombol-keluar").addEventListener("click", async () => {
  await kirim({ aksi: "keluar" });
  await mulai();
});

mulai();
