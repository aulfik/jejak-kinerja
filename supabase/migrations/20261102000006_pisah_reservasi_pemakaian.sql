-- Pemakaian AI dicatat satu baris per panggilan model oleh server; baris reservasi kuota tetap sebagai
-- penanda 0 token. selesaikan_reservasi menimpa baris reservasi dengan token panggilan pertama saja,
-- sehingga panggilan lain dalam satu putaran realisasi (dan pengulangan otomatis) tidak tercatat.
drop function if exists public.selesaikan_reservasi(uuid, text, int, int, int);
