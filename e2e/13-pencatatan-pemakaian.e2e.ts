import { test, expect } from "./uji";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { ambilUserIdDariEmail, aturSaldoKredit, buatEmailUji, buatKlienNodePengguna, kepalaAsal, loginLewatUI, siapkanRencanaViaUI } from "./helper";

// psql tanpa header (-tA) supaya keluarannya bisa langsung dibaca sebagai angka atau teks.
function psql(sql: string): string {
  return execFileSync(
    "docker",
    ["exec", "supabase_db_jejak-kinerja", "psql", "-U", "postgres", "-d", "postgres", "-tA", "-c", sql],
    { encoding: "utf-8" },
  ).trim();
}

// Setiap panggilan model tercatat di ai_usage dan memotong kredit sesuai tokennya (trigger ai_usage_tagih).
test.describe("Skenario 13 — Pencatatan pemakaian dan pemotongan kredit", () => {
  test("putaran realisasi per RHK: satu baris pemakaian dan satu potongan per RHK, penahanan lunas", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "cukup di satu proyek; tidak bergantung tampilan");

    const email = buatEmailUji("pemakaian");
    await loginLewatUI(page, email);
    await siapkanRencanaViaUI(page);

    const userId = ambilUserIdDariEmail(email);
    const hariIni = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
    psql(
      `insert into public.logs (user_id, rhk_id, tanggal, nama_aktivitas, deskripsi, kuantitas, satuan)
       select user_id, id, '${hariIni}', 'Kegiatan contoh ' || code, 'Terlaksana kegiatan contoh untuk uji.', 1, 'Kegiatan'
       from public.rhk where user_id = '${userId}'`,
    );
    const daftarKode = psql(
      `select string_agg(code, ',' order by urutan) from public.rhk where user_id = '${userId}'`,
    ).split(",");
    expect(daftarKode.length).toBeGreaterThanOrEqual(2);

    const hitung = (sql: string) => Number(psql(sql));
    const saldoSebelum = hitung(`select sum(jumlah) from public.kredit_mutasi where user_id = '${userId}'`);
    const periode = `TW${Math.floor((Number(hariIni.slice(5, 7)) - 1) / 3) + 1}`;
    const putaranId = randomUUID();
    const jawaban = await Promise.all(
      daftarKode.map((rhkCode) =>
        page.request.post("/api/realisasi", { headers: kepalaAsal(page), data: { periode, rhkCode, putaranId } }),
      ),
    );
    expect(jawaban.map((j) => j.status())).toEqual(daftarKode.map(() => 200));

    const filter = `user_id = '${userId}' and fitur = 'realisasi' and permintaan_id = '${putaranId}'`;
    expect(hitung(`select count(*) from public.ai_usage where ${filter} and model = 'reservasi'`)).toBe(0);
    expect(hitung(`select count(*) from public.ai_usage where ${filter}`)).toBe(daftarKode.length);
    expect(hitung(`select count(*) from public.kredit_mutasi where ${filter} and jenis = 'pakai'`)).toBe(daftarKode.length);
    // Potongan = rumus kredit_dari_token dari setiap baris pemakaian.
    const tagihan = hitung(
      `select sum(public.kredit_dari_token(model, input_tokens, output_tokens, cache_read_tokens)) from public.ai_usage where ${filter}`,
    );
    expect(tagihan).toBeGreaterThan(0);
    expect(hitung(`select sum(jumlah) from public.kredit_mutasi where user_id = '${userId}'`)).toBe(saldoSebelum - tagihan);

    // Pengguna tidak bisa menambah kredit sendiri: tabel mutasi tanpa policy tulis, fungsi admin tidak bisa dipanggil.
    const saldoKini = hitung(`select sum(jumlah) from public.kredit_mutasi where user_id = '${userId}'`);
    const { sb } = await buatKlienNodePengguna(email);
    const sisip = await sb.from("kredit_mutasi").insert({ user_id: userId, jumlah: 99999, jenis: "beli" });
    expect(sisip.error).not.toBeNull();
    const admin = await sb.rpc("admin_tambah_kredit", { p_email: email, p_jumlah: 99999 });
    expect(admin.error).not.toBeNull();
    const lama = await sb.rpc("selesaikan_reservasi", {
      p_permintaan_id: putaranId, p_model: "x", p_input_tokens: 0, p_output_tokens: 0, p_cache_read_tokens: 0,
    });
    expect(lama.error).not.toBeNull();
    expect(hitung(`select sum(jumlah) from public.kredit_mutasi where user_id = '${userId}'`)).toBe(saldoKini);

    // Saldo di bawah perkiraan → 402, tanpa panggilan AI baru.
    aturSaldoKredit(email, 3);
    const barisSebelum = hitung(`select count(*) from public.ai_usage where user_id = '${userId}'`);
    const lagi = await page.request.post("/api/realisasi", {
      headers: kepalaAsal(page),
      data: { periode, rhkCode: daftarKode[0], putaranId: randomUUID() },
    });
    expect(lagi.status()).toBe(402);
    expect((await lagi.json()).kreditHabis).toBe(true);
    expect(hitung(`select count(*) from public.ai_usage where user_id = '${userId}'`)).toBe(barisSebelum);
  });
});
