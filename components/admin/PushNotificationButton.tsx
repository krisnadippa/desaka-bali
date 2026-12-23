"use client";

import { useEffect, useState } from "react";
import { BellRing, Download, Smartphone } from "lucide-react";

function urlBase64ToUint8Array(base64String: string): ArrayBuffer {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray.buffer;
}

export default function PushNotificationButton() {
  const [supported, setSupported] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<any>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);

    if ("serviceWorker" in navigator && "PushManager" in window) {
      setSupported(true);
      navigator.serviceWorker
        .register("/sw.js")
        .then(async (reg) => {
          const existing = await reg.pushManager.getSubscription();
          setSubscribed(Boolean(existing));
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice?.outcome === "accepted") {
        setInstallPrompt(null);
      }
    } catch {
      // ignore
    }
  };

  const handleTogglePush = async () => {
    if (!supported || loading) return;
    setLoading(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();

      if (existing) {
        if (!window.confirm("Nonaktifkan notifikasi push HP di perangkat ini?")) {
          setLoading(false);
          return;
        }
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: existing.endpoint }),
        });
        await existing.unsubscribe();
        setSubscribed(false);
        return;
      }

      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        alert(
          "Izin notifikasi ditolak. Aktifkan izin notifikasi di pengaturan browser/HP Anda."
        );
        return;
      }

      const keyRes = await fetch("/api/push/subscribe");
      const keyJson = await keyRes.json();
      const publicKey = (keyJson?.publicKey || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "").trim();
      if (!publicKey) {
        alert("VAPID Public Key belum dikonfigurasi.");
        return;
      }

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });

      const subJson = sub.toJSON();
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: subJson.endpoint,
          keys: subJson.keys,
          sendTest: true,
        }),
      });

      const resJson = await res.json().catch(() => ({}));
      if (res.ok) {
        setSubscribed(true);
        if (resJson?.sent === 0) {
          alert(
            `Perangkat tersimpan (role: ${resJson?.role || "-"}), tapi notif uji coba gagal terkirim (sent=0, failed=${resJson?.failed ?? 0}). Pastikan VAPID_PRIVATE_KEY di Vercel sudah benar.`
          );
        }
      }
    } catch (err) {
      console.error("Push toggle error:", err);
      alert("Gagal mengaktifkan notifikasi push di perangkat ini.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center gap-1.5">
      {installPrompt && (
        <button
          type="button"
          onClick={handleInstallApp}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-orange-200 bg-orange-50 text-[#C2410C] hover:bg-orange-100 text-[12px] font-semibold transition-colors cursor-pointer"
          title="Install Aplikasi Desaka ke HP / Desktop"
        >
          <Download size={14} />
          <span className="hidden sm:inline">Install App</span>
        </button>
      )}

      {supported && (
        <button
          type="button"
          onClick={handleTogglePush}
          disabled={loading}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[12px] font-semibold transition-colors cursor-pointer ${
            subscribed
              ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          }`}
          title={
            subscribed
              ? "Notifikasi Push HP Aktif (klik untuk nonaktifkan)"
              : "Aktifkan Notifikasi Push ke HP / Browser"
          }
        >
          {subscribed ? <BellRing size={14} /> : <Smartphone size={14} />}
          <span className="hidden md:inline">
            {loading ? "Memproses..." : subscribed ? "Notif HP Aktif" : "Aktifkan Notif HP"}
          </span>
        </button>
      )}
    </div>
  );
}
