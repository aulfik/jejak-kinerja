(function () {
  try {
    var m = document.cookie.match(/(?:^|;\s*)skp_tema=([^;]+)/);
    var v = m ? decodeURIComponent(m[1]) : "";
    if (v === "gelap" || v === "sistem" || v === "terang") {
      document.documentElement.dataset.tema = v;
    }
  } catch {}
})();
