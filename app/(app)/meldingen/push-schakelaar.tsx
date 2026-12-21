"use client";

import { useEffect, useState } from "react";
import { bewaarPushAbonnement, verwijderPushAbonnement } from "./actions";

type Staat = "laden" | "niet_ondersteund" | "installeren" | "geblokkeerd" | "uit" | "aan";

const naarBytes = (b64: string) => {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const bin = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
const sleutelNaarTekst = (buf: ArrayBuffer | null) => (buf ? btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : "");

/** Zet pushmeldingen aan of uit voor dit apparaat. Op een iPhone werkt het pas als het CRM op het beginscherm staat. */
export default function PushSchakelaar({ publiekeSleutel }: { publiekeSleutel: string | null }) {
  const [staat, setStaat] = useState<Staat>("laden");
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState<string | null>(null);

  useEffect(() => {
    let weg = false;
    (async () => {
      const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
      if (iOS && !standalone) return void (!weg && setStaat("installeren"));
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return void (!weg && setStaat("niet_ondersteund"));
      if (Notification.permission === "denied") return void (!weg && setStaat("geblokkeerd"));
      try {
        const reg = await navigator.serviceWorker.register("/sw.js");
        const sub = await reg.pushManager.getSubscription();
        if (!weg) setStaat(sub && Notification.permission === "granted" ? "aan" : "uit");
      } catch {
        if (!weg) setStaat("niet_ondersteund");
      }
    })();
    return () => { weg = true; };
  }, []);

  async function aanzetten() {
    if (!publiekeSleutel) return;
    setBezig(true); setFout(null);
    try {
      const toestemming = await Notification.requestPermission();
      if (toestemming !== "granted") { setStaat(toestemming === "denied" ? "geblokkeerd" : "uit"); return; }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: naarBytes(publiekeSleutel) as BufferSource }));
      const uit = await bewaarPushAbonnement({ endpoint: sub.endpoint, p256dh: sleutelNaarTekst(sub.getKey("p256dh")), auth: sleutelNaarTekst(sub.getKey("auth")), apparaat: navigator.userAgent.slice(0, 200) });
      if (!uit.ok) { await sub.unsubscribe(); setFout("Het opslaan is niet gelukt. Probeer het opnieuw."); return; }
      setStaat("aan");
    } catch {
      setFout("Aanzetten is niet gelukt. Probeer het opnieuw.");
    } finally {
      setBezig(false);
    }
  }

  async function uitzetten() {
    setBezig(true); setFout(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) { await verwijderPushAbonnement(sub.endpoint); await sub.unsubscribe(); }
      setStaat("uit");
    } catch {
      setFout("Uitzetten is niet gelukt. Probeer het opnieuw.");
    } finally {
      setBezig(false);
    }
  }

  const kader = "mt-3 rounded-md border border-stone-200 bg-white px-4 py-3 text-sm";
  if (!publiekeSleutel) return <div className={kader}><b>Pushmeldingen op je telefoon:</b> nog niet ingesteld. Vraag de beheerder om de sleutels in Vercel te zetten.</div>;
  if (staat === "laden") return <div className={kader}>Pushmeldingen op je telefoon: even laden…</div>;
  if (staat === "installeren") return (
    <div className={kader}>
      <b>Pushmeldingen op je iPhone:</b> zet KernCRM eerst op je beginscherm. Open deze pagina in Safari, tik op Deel en kies <b>Zet op beginscherm</b>. Open KernCRM daarna vanaf het beginscherm en kom hier terug.
    </div>
  );
  if (staat === "niet_ondersteund") return <div className={kader}><b>Pushmeldingen op je telefoon:</b> deze browser ondersteunt ze niet. Probeer Chrome (Android) of Safari vanaf het beginscherm (iPhone).</div>;
  if (staat === "geblokkeerd") return <div className={kader}><b>Pushmeldingen op je telefoon:</b> geblokkeerd in je browserinstellingen voor deze site. Sta meldingen toe in de instellingen van je telefoon of browser en laad de pagina opnieuw.</div>;
  return (
    <div className={`${kader} flex flex-wrap items-center gap-3`}>
      <span>Pushmeldingen op dit apparaat: <b>{staat === "aan" ? "aan" : "uit"}</b>.</span>
      <button type="button" disabled={bezig} onClick={staat === "aan" ? uitzetten : aanzetten} className="rounded-md border border-stone-300 px-3 py-1.5 font-semibold hover:bg-stone-50 disabled:opacity-50">
        {staat === "aan" ? "Uitzetten" : "Aanzetten"}
      </button>
      {fout && <span role="alert" className="text-red-700">{fout}</span>}
    </div>
  );
}
