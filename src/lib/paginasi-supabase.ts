export interface HasilHalaman<T> {
  data: T[] | null;
  error: { message: string; code?: string } | null;
}

/**
 * Mengambil seluruh baris dari kueri PostgREST lintas halaman `.range(dari, sampai)`
 * agar tidak terpotong diam-diam pada batas bawaan 1000 baris.
 */
export async function ambilSemuaHalaman<T>(
  ambil: (dari: number, sampai: number) => PromiseLike<HasilHalaman<T>>,
  ukuranHalaman = 1000,
): Promise<HasilHalaman<T>> {
  const hasil: T[] = [];
  let dari = 0;

  while (true) {
    const sampai = dari + ukuranHalaman - 1;
    const { data, error } = await ambil(dari, sampai);
    if (error) {
      return { data: null, error };
    }
    const baris = data ?? [];
    hasil.push(...baris);
    if (baris.length < ukuranHalaman) {
      return { data: hasil, error: null };
    }
    dari += ukuranHalaman;
  }
}

/** Memecah daftar ID menjadi batch kecil agar filter `.in(...)` tidak melebihi batas panjang URL PostgREST. */
export function pecahBatch<T>(daftar: T[], ukuran = 100): T[][] {
  const hasil: T[][] = [];
  for (let i = 0; i < daftar.length; i += ukuran) {
    hasil.push(daftar.slice(i, i + ukuran));
  }
  return hasil;
}
