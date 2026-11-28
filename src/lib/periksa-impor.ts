// Pengaman impor: judul RHK harus berasal dari dokumen. DeepSeek pernah menalar dengan benar
// tetapi menulis JSON berisi RHK karangan ("pembelajaran daring") yang tidak ada di masukan.

const kata = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .split(" ")
    .filter((k) => k.length >= 4);

/** Bagian kata judul (≥ 4 huruf) yang tidak ditemukan di sumber; 0 bila judul terlalu pendek untuk dinilai. */
export function porsiAsing(judul: string, sumber: Set<string>): number {
  const k = kata(judul);
  if (k.length < 2) return 0;
  return k.filter((x) => !sumber.has(x)).length / k.length;
}

/** Pesan masalah untuk `periksa` bila ada judul RHK yang tidak tertulis di dokumen; null bila aman. */
export function periksaRhkBersumber(rhk: { code: string; title: string }[], sumber: string | null): string | null {
  if (!sumber) return null;
  const ada = new Set(kata(sumber));
  const asing = rhk.filter((r) => porsiAsing(r.title, ada) > 0.4);
  if (!asing.length) return null;
  const daftar = asing.map((r) => `${r.code} "${r.title}"`).join("; ");
  return `judul RHK berikut tidak ada di dokumen: ${daftar}. Salin judul RHK persis dari dokumen, jangan menambah RHK yang tidak tertulis.`;
}
