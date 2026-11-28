// Berjalan di dunia MAIN halaman portal agar bisa memakai jQuery/Summernote/Select2 milik portal.
// Hanya menerima perintah dari content script ekstensi lewat CustomEvent; tidak pernah menekan Simpan.
(function () {
  if (window.__JK_BRIDGE__) return;
  window.__JK_BRIDGE__ = true;

  document.addEventListener("JK_AKSI", function (e) {
    var d = (e && e.detail) || {};
    var jq = window.jQuery || window.$;
    try {
      if (d.aksi === "summernote" && jq && jq(d.selector).length && typeof jq(d.selector).summernote === "function") {
        jq(d.selector).summernote("code", d.html || "");
      } else if (d.aksi === "select2" && jq && jq(d.selector).length) {
        jq(d.selector).val(d.value || null).trigger("change");
      } else if (d.aksi === "buka_tambah") {
        if (typeof window.tambah_log === "function") window.tambah_log();
        else if (jq && jq("#modalTambah").length && typeof jq("#modalTambah").modal === "function") jq("#modalTambah").modal("show");
        else {
          var tombol = Array.prototype.find.call(document.querySelectorAll("button, a"), function (b) {
            return /tambah log/i.test(b.textContent || "");
          });
          if (tombol) tombol.click();
        }
      }
    } catch (err) {
      console.warn("[Jejak Kinerja] aksi halaman gagal:", err);
    }
  });
})();
