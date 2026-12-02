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

function tampilHasilCatat(pesanId, draf) {
  const wadah = $("hasil-catat-cepat");
  wadah.textContent = "";
  wadah.hidden = false;

  const balasan = document.createElement("p");
  balasan.className = "kecil";
  balasan.textContent = draf?.balasan || "Draf siap diperiksa.";
  wadah.appendChild(balasan);

  const entri = Array.isArray(draf?.entri) ? draf.entri : [];
  entri.forEach((e, indeks) => {
    const kartu = document.createElement("div");
    kartu.className = "draf-kartu";

    const judul = document.createElement("p");
    judul.className = "draf-judul";
    judul.textContent = e.namaAktivitas || "Kegiatan";

    const meta = document.createElement("p");
    meta.className = "draf-meta";
    const kode = e.isHoliday ? "Libur/Cuti" : e.rhkCode || "Menunggu RHK";
    meta.textContent = `${e.tanggal || "-"} · ${kode}${!e.isHoliday && e.kuantitas ? ` · ${e.kuantitas} ${e.satuan || "Kegiatan"}` : ""}`;

    const desk = document.createElement("p");
    desk.className = "kecil";
    desk.textContent = e.deskripsi || "";

    kartu.appendChild(judul);
    kartu.appendChild(meta);
    kartu.appendChild(desk);

    if (pesanId) {
      const tombol = document.createElement("button");
      tombol.type = "button";
      tombol.textContent = "Setujui & Simpan";
      tombol.addEventListener("click", async () => {
        tombol.disabled = true;
        tombol.textContent = "Menyimpan…";
        const res = await kirim({ aksi: "setujuiDraf", pesanId, indeks });
        if (!res.ok) {
          tombol.disabled = false;
          tombol.textContent = "Setujui & Simpan";
          pesan(res.data?.galat || "Gagal menyimpan log.");
          return;
        }
        tombol.remove();
        const status = document.createElement("p");
        status.className = "draf-status";
        status.textContent = res.data?.duplikat ? "Sudah tersimpan sebelumnya." : "Tersimpan ke Log SKP.";
        kartu.appendChild(status);
        await muatRingkasan(true);
      });
      kartu.appendChild(tombol);
    }

    wadah.appendChild(kartu);
  });
}

$("form-catat-cepat").addEventListener("submit", async (e) => {
  e.preventDefault();
  const teks = $("input-catat-cepat").value.trim();
  if (teks.length < 2) return pesan("Tulis ringkasan kegiatan minimal 2 karakter.");

  pesan("");
  const tombol = $("tombol-catat-cepat");
  tombol.disabled = true;
  tombol.textContent = "Menyusun draf…";
  const r = await kirim({ aksi: "catatCepat", pesan: teks });
  tombol.disabled = false;
  tombol.textContent = "Susun draf";

  if (!r.ok) {
    pesan(r.data?.galat || "Gagal menyusun draf.");
    return;
  }
  $("input-catat-cepat").value = "";
  tampilHasilCatat(r.data?.pesanId, r.data?.draf);
});

mulai();
