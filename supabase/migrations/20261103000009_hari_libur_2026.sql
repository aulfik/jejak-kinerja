-- Libur nasional dan cuti bersama 2026.
-- Sumber: SKB Menteri Agama, Menteri Ketenagakerjaan, dan Menteri PANRB
-- No. 1497/2025, 2/2025, 5/2025 (setneg.go.id, "Inilah SKB 3 Menteri Libur Nasional dan Cuti Bersama 2026").
insert into public.hari_libur (tanggal, nama, jenis) values
  ('2026-01-01', 'Tahun Baru 2026 Masehi', 'nasional'),
  ('2026-01-16', 'Isra Mikraj Nabi Muhammad SAW', 'nasional'),
  ('2026-02-16', 'Cuti bersama Tahun Baru Imlek 2577 Kongzili', 'cuti_bersama'),
  ('2026-02-17', 'Tahun Baru Imlek 2577 Kongzili', 'nasional'),
  ('2026-03-18', 'Cuti bersama Hari Suci Nyepi', 'cuti_bersama'),
  ('2026-03-19', 'Hari Suci Nyepi (Tahun Baru Saka 1948)', 'nasional'),
  ('2026-03-20', 'Cuti bersama Idulfitri 1447 H', 'cuti_bersama'),
  ('2026-03-21', 'Idulfitri 1447 H', 'nasional'),
  ('2026-03-22', 'Idulfitri 1447 H', 'nasional'),
  ('2026-03-23', 'Cuti bersama Idulfitri 1447 H', 'cuti_bersama'),
  ('2026-03-24', 'Cuti bersama Idulfitri 1447 H', 'cuti_bersama'),
  ('2026-04-03', 'Wafat Yesus Kristus', 'nasional'),
  ('2026-04-05', 'Kebangkitan Yesus Kristus (Paskah)', 'nasional'),
  ('2026-05-01', 'Hari Buruh Internasional', 'nasional'),
  ('2026-05-14', 'Kenaikan Yesus Kristus', 'nasional'),
  ('2026-05-15', 'Cuti bersama Kenaikan Yesus Kristus', 'cuti_bersama'),
  ('2026-05-27', 'Iduladha 1447 H', 'nasional'),
  ('2026-05-28', 'Cuti bersama Iduladha 1447 H', 'cuti_bersama'),
  ('2026-05-31', 'Hari Raya Waisak 2570 BE', 'nasional'),
  ('2026-06-01', 'Hari Lahir Pancasila', 'nasional'),
  ('2026-06-16', '1 Muharam Tahun Baru Islam 1448 H', 'nasional'),
  ('2026-08-17', 'Proklamasi Kemerdekaan', 'nasional'),
  ('2026-08-25', 'Maulid Nabi Muhammad SAW', 'nasional'),
  ('2026-12-24', 'Cuti bersama Kelahiran Yesus Kristus', 'cuti_bersama'),
  ('2026-12-25', 'Kelahiran Yesus Kristus', 'nasional')
on conflict (tanggal) do update set nama = excluded.nama, jenis = excluded.jenis;
