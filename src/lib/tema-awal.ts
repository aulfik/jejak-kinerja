/**
 * Skrip inline blocking untuk menerapkan preferensi tema dan lebar halaman dari cookie sebelum first paint,
 * mencegah kilatan tema terang (FOUC) pada pengguna tema gelap.
 */
export const SKRIP_TEMA_AWAL =
  "(function(){try{var d=document.documentElement.dataset,c=document.cookie,t=c.match(/(?:^|;\\s*)skp_tema=(terang|gelap|sistem)(?:;|$)/),l=c.match(/(?:^|;\\s*)skp_lebar=(penuh|boxed)(?:;|$)/);if(t)d.tema=t[1];if(l)d.lebar=l[1]}catch{}})();";
