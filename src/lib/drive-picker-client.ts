"use client";

import type { PilihanDrive, StatusDrive } from "@/lib/drive";
import { bangunUrlBerkasDrive, bangunUrlFolderDrive } from "@/lib/drive";

interface GooglePickerGlobal {
  gapi?: {
    load: (name: string, cb: () => void) => void;
  };
  google?: {
    picker?: {
      ViewId: { DOCS: string; FOLDERS: string };
      Action: { PICKED: string; CANCEL: string };
      DocsView: new (viewId?: string) => {
        setIncludeFolders: (v: boolean) => unknown;
        setSelectFolderEnabled: (v: boolean) => unknown;
        setMimeTypes?: (v: string) => unknown;
      };
      PickerBuilder: new () => {
        addView: (view: unknown) => unknown;
        setOAuthToken: (token: string) => unknown;
        setDeveloperKey: (key: string) => unknown;
        setAppId: (id: string) => unknown;
        setLocale: (locale: string) => unknown;
        setCallback: (cb: (data: PickerCallbackData) => void) => unknown;
        build: () => { setVisible: (v: boolean) => void };
      };
    };
  };
}

interface PickerCallbackData {
  action?: string;
  docs?: { id?: string; name?: string; url?: string; mimeType?: string }[];
}

let janjiScriptPicker: Promise<void> | null = null;
let janjiStatusDrive: Promise<StatusDrive | null> | null = null;

/** Mengambil status tautan Google Drive saat ini (di-cache per sesi halaman, bisa di-reset saat ada perubahan). */
export function ambilStatusDriveKlien(paksaSegar = false): Promise<StatusDrive | null> {
  if (paksaSegar || !janjiStatusDrive) {
    janjiStatusDrive = fetch("/api/integrasi/drive", { method: "GET" })
      .then((res) => (res.ok ? (res.json() as Promise<StatusDrive>) : null))
      .catch(() => null);
  }
  return janjiStatusDrive;
}

export function resetCacheStatusDriveKlien() {
  janjiStatusDrive = null;
}

function muatScriptPicker(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("Hanya tersedia di browser."));
  const g = window as unknown as GooglePickerGlobal;
  if (g.google?.picker) return Promise.resolve();
  if (janjiScriptPicker) return janjiScriptPicker;

  janjiScriptPicker = new Promise<void>((resolve, reject) => {
    const selesaiLoad = () => {
      const gg = window as unknown as GooglePickerGlobal;
      if (!gg.gapi?.load) {
        reject(new Error("Skrip Google Picker gagal dimuat."));
        return;
      }
      gg.gapi.load("picker", () => {
        const siap = (window as unknown as GooglePickerGlobal).google?.picker;
        if (siap) resolve();
        else reject(new Error("Modul Google Picker tidak tersedia."));
      });
    };

    const ada = document.querySelector<HTMLScriptElement>('script[src="https://apis.google.com/js/api.js"]');
    if (ada) {
      if ((window as unknown as GooglePickerGlobal).gapi?.load) selesaiLoad();
      else ada.addEventListener("load", selesaiLoad, { once: true });
      return;
    }

    const s = document.createElement("script");
    s.src = "https://apis.google.com/js/api.js";
    s.async = true;
    s.onload = selesaiLoad;
    s.onerror = () => {
      janjiScriptPicker = null;
      reject(new Error("Gagal memuat Google Picker dari apis.google.com."));
    };
    document.head.appendChild(s);
  });

  return janjiScriptPicker;
}

export async function bukaGooglePicker(mode: "folder" | "file"): Promise<PilihanDrive | null> {
  const res = await fetch("/api/integrasi/drive/picker");
  const json = (await res.json().catch(() => ({}))) as {
    apiKey?: string;
    appId?: string | null;
    accessToken?: string;
    galat?: string;
  };
  if (!res.ok || !json.apiKey || !json.accessToken) {
    throw new Error(json.galat || "Google Picker belum siap dibuka.");
  }

  await muatScriptPicker();
  const pickerApi = (window as unknown as GooglePickerGlobal).google?.picker;
  if (!pickerApi) throw new Error("Google Picker tidak tersedia di browser ini.");

  return new Promise<PilihanDrive | null>((resolve) => {
    const view =
      mode === "folder"
        ? new pickerApi.DocsView(pickerApi.ViewId.FOLDERS)
        : new pickerApi.DocsView(pickerApi.ViewId.DOCS);

    if (mode === "folder") {
      view.setIncludeFolders(true);
      view.setSelectFolderEnabled(true);
    } else {
      view.setIncludeFolders(true);
      view.setSelectFolderEnabled(false);
    }

    const builder = new pickerApi.PickerBuilder();
    builder.addView(view);
    builder.setOAuthToken(json.accessToken!);
    builder.setDeveloperKey(json.apiKey!);
    if (json.appId) builder.setAppId(json.appId);
    builder.setLocale("id");
    builder.setCallback((data: PickerCallbackData) => {
      if (data.action === pickerApi.Action.PICKED && data.docs?.[0]?.id) {
        const doc = data.docs[0];
        const id = doc.id!;
        const mimeType = doc.mimeType ?? "";
        const adalahFolder = mimeType === "application/vnd.google-apps.folder";
        const url = doc.url || (adalahFolder ? bangunUrlFolderDrive(id) : bangunUrlBerkasDrive(id));
        resolve({
          id,
          nama: doc.name || "Berkas Google Drive",
          url,
          mimeType,
        });
      } else if (data.action === pickerApi.Action.CANCEL) {
        resolve(null);
      }
    });

    const picker = builder.build();
    picker.setVisible(true);
  });
}
