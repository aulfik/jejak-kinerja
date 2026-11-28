-- Libur nasional dan cuti bersama 2027.
-- Sumber: SKB Menteri Agama, Menteri Ketenagakerjaan, dan Menteri PANRB
-- No. 1205/2026, 3/2026, 2/2026, ditandatangani 15 September 2026
-- (setneg.go.id, "Inilah SKB 3 Menteri Libur Nasional dan Cuti Bersama 2027").
insert into public.hari_libur (tanggal, nama, jenis) values
  ('2027-01-01', 'Tahun Baru 2027 Masehi', 'nasional'),
  ('2027-01-05', 'Isra Mikraj Nabi Muhammad SAW', 'nasional'),
  ('2027-02-05', 'Cuti bersama Tahun Baru Imlek 2578 Kongzili', 'cuti_bersama'),
  ('2027-02-06', 'Tahun Baru Imlek 2578 Kongzili', 'nasional'),
  ('2027-03-08', 'Hari Suci Nyepi (Tahun Baru Saka 1949)', 'nasional'),
  ('2027-03-09', 'Cuti bersama Idulfitri 1448 H', 'cuti_bersama'),
  ('2027-03-10', 'Idulfitri 1448 H', 'nasional'),
  ('2027-03-11', 'Idulfitri 1448 H', 'nasional'),
  ('2027-03-12', 'Cuti bersama Idulfitri 1448 H', 'cuti_bersama'),
  ('2027-03-15', 'Cuti bersama Idulfitri 1448 H', 'cuti_bersama'),
  ('2027-03-25', 'Cuti bersama Wafat Yesus Kristus', 'cuti_bersama'),
  ('2027-03-26', 'Wafat Yesus Kristus', 'nasional'),
  ('2027-03-28', 'Kebangkitan Yesus Kristus (Paskah)', 'nasional'),
  ('2027-05-01', 'Hari Buruh Internasional', 'nasional'),
  ('2027-05-06', 'Kenaikan Yesus Kristus', 'nasional'),
  ('2027-05-17', 'Iduladha 1448 H', 'nasional'),
  ('2027-05-18', 'Cuti bersama Iduladha 1448 H', 'cuti_bersama'),
  ('2027-05-19', 'Cuti bersama Waisak 2571 BE', 'cuti_bersama'),
  ('2027-05-20', 'Hari Raya Waisak 2571 BE', 'nasional'),
  ('2027-06-01', 'Hari Lahir Pancasila', 'nasional'),
  ('2027-06-06', '1 Muharam Tahun Baru Islam 1449 H', 'nasional'),
  ('2027-08-15', 'Maulid Nabi Muhammad SAW', 'nasional'),
  ('2027-08-17', 'Proklamasi Kemerdekaan', 'nasional'),
  ('2027-12-24', 'Cuti bersama Kelahiran Yesus Kristus', 'cuti_bersama'),
  ('2027-12-25', 'Kelahiran Yesus Kristus (Natal)', 'nasional'),
  ('2027-12-26', 'Isra Mikraj Nabi Muhammad SAW', 'nasional')
on conflict (tanggal) do update set nama = excluded.nama, jenis = excluded.jenis;
