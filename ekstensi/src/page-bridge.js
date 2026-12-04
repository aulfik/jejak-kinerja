// Berjalan di dunia MAIN halaman portal agar bisa memakai jQuery/Summernote/Select2/evoCalendar milik portal.
// Hanya menerima perintah aman dari content script ekstensi lewat CustomEvent; tidak pernah menekan Simpan.
(function () {
  if (window.__JK_BRIDGE__) return;
  window.__JK_BRIDGE__ = true;

  function bersihEvent(ev) {
    if (!ev || typeof ev !== "object") return null;
    return {
      id: ev.id == null ? "" : String(ev.id),
      name: ev.name == null ? "" : String(ev.name),
      description: ev.description == null ? "" : String(ev.description),
      date: ev.date == null ? "" : String(ev.date),
      type: ev.type == null ? "" : String(ev.type),
    };
  }

  function kirimPerubahanTanggal(raw) {
    if (!raw) return;
    document.dispatchEvent(new CustomEvent("JK_PORTAL_BERUBAH", { detail: { tanggal: String(raw) } }));
  }

  function pasangPendengarKalender() {
    var jq = window.jQuery || window.$;
    if (!jq) return;
    var cal = jq("#evoCalendar");
    if (cal.length && !cal.data("jkAttached")) {
      cal.data("jkAttached", true);
      cal.on("selectDate", function (_e, newDate) {
        kirimPerubahanTanggal(newDate);
      });
      cal.on("selectMonth", function () {
        kirimPerubahanTanggal(cal.evoCalendar("getActiveDate"));
      });
    }
    jq(document)
      .off("changeDate.jk")
      .on("changeDate.jk", "#create_tanggal, #update_tanggal", function () {
        kirimPerubahanTanggal(this.value);
      });
  }

  function cariSemuaEventKalender(jq, cal, activeEvents) {
    if (cal && cal.length) {
      try {
        var instLangsung = cal.data("evoCalendar");
        var arrLangsung = (instLangsung && instLangsung.options && instLangsung.options.calendarEvents) || (instLangsung && instLangsung.calendarEvents);
        if (Array.isArray(arrLangsung) && arrLangsung.length) return arrLangsung.map(bersihEvent).filter(Boolean);
        var semuaData = cal.data() || {};
        var nilaiData = Object.keys(semuaData).map(function (k) {
          return semuaData[k];
        });
        for (var i = 0; i < nilaiData.length; i++) {
          var v = nilaiData[i];
          var arr = (v && v.options && v.options.calendarEvents) || (v && v.calendarEvents);
          if (Array.isArray(arr) && arr.length) return arr.map(bersihEvent).filter(Boolean);
        }
      } catch {}
    }
    if (Array.isArray(window.myEvents) && window.myEvents.length) {
      return window.myEvents.map(bersihEvent).filter(Boolean);
    }
    if (Array.isArray(activeEvents) && activeEvents.length) {
      return activeEvents.slice();
    }
    return [];
  }

  document.addEventListener("JK_AKSI", function (e) {
    var d = (e && e.detail) || {};
    var jq = window.jQuery || window.$;
    try {
      if (d.aksi === "summernote" && jq && jq(d.selector).length && typeof jq(d.selector).summernote === "function") {
        jq(d.selector).summernote("code", d.html || "");
      } else if (d.aksi === "select2" && jq && jq(d.selector).length) {
        jq(d.selector).val(d.value || null).trigger("change");
      } else if (d.aksi === "buka_realisasi" && /^\d+$/.test(String(d.hasilKerjaId || ""))) {
        if (typeof window.form_isi_realisasi === "function") {
          window.form_isi_realisasi(Number(d.hasilKerjaId));
        } else {
          var btnReal = document.querySelector("[onclick*='form_isi_realisasi(" + String(d.hasilKerjaId) + ")']");
          if (btnReal) btnReal.click();
        }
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

  // Permintaan baca-saja dari content script untuk mendeteksi tanggal/event kalender & isi Summernote.
  document.addEventListener("JK_BACA", function (e) {
    var d = (e && e.detail) || {};
    var jq = window.jQuery || window.$;
    var activeDate = null;
    var activeEvents = [];
    var calendarEvents = [];
    var deskripsiHtml = null;

    try {
      pasangPendengarKalender();
      if (jq) {
        var cal = jq("#evoCalendar");
        if (cal.length && typeof cal.evoCalendar === "function") {
          try {
            activeDate = cal.evoCalendar("getActiveDate") || null;
          } catch {}
          try {
            var act = cal.evoCalendar("getActiveEvents") || [];
            if (Array.isArray(act)) activeEvents = act.map(bersihEvent).filter(Boolean);
          } catch {}
        }
        calendarEvents = cariSemuaEventKalender(jq, cal, activeEvents);
        if (d.deskripsiSelector && jq(d.deskripsiSelector).length && typeof jq(d.deskripsiSelector).summernote === "function") {
          try {
            deskripsiHtml = jq(d.deskripsiSelector).summernote("code");
          } catch {}
        }
      }
    } catch (err) {
      console.warn("[Jejak Kinerja] baca halaman gagal:", err);
    }

    document.dispatchEvent(
      new CustomEvent("JK_HASIL", {
        detail: {
          reqId: d.reqId || null,
          activeDate: activeDate,
          activeEvents: activeEvents,
          calendarEvents: calendarEvents,
          deskripsiHtml: deskripsiHtml,
        },
      }),
    );
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", pasangPendengarKalender);
  } else {
    pasangPendengarKalender();
  }
})();
