import { sendNotification, setVapidDetails } from "web-push";
import { maakBeheerClient } from "@/lib/supabase/beheer";
import { basisUrl } from "./basis-url";
import type { MeldingSoort } from "./mail-tekst";
import { isPushEndpoint, maakPushBericht } from "./push-tekst";

type Klaar = { project_id?: string | null; tekst?: string | null; abonnementen?: { id: string; endpoint: string; p256dh: string; auth: string }[] };

/**
 * Stuurt de meldingen van een offerte (geopend of getekend) als pushbericht naar de aangemelde apparaten van de ontvangers. Gooit nooit een fout:
 * de klant mag er niets van merken. Vereist VAPID_PRIVATE_KEY en NEXT_PUBLIC_VAPID_PUBLIC_KEY; zonder die sleutels gebeurt er niets.
 */
export async function pushMeldingen(token: string, soort: MeldingSoort): Promise<void> {
  try {
    const publiek = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const prive = process.env.VAPID_PRIVATE_KEY;
    const onderwerp = process.env.VAPID_SUBJECT?.trim() || basisUrl();
    const db = maakBeheerClient();
    if (!publiek || !prive || !onderwerp || !db) return;
    const { data } = await db.rpc("melding_push_klaarzetten", { p_token: token, p_soort: soort });
    const k = (data ?? {}) as Klaar;
    if (!k.abonnementen?.length || !k.tekst) return;
    setVapidDetails(onderwerp, publiek, prive);
    const bericht = JSON.stringify(maakPushBericht(soort, k.tekst, k.project_id));
    const weg: string[] = [];
    await Promise.all(k.abonnementen.map(async (a) => {
      if (!isPushEndpoint(a.endpoint)) return;
      try {
        await sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, bericht, { TTL: 60 * 60 * 24, urgency: "high", timeout: 10_000 });
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) weg.push(a.id);
        else console.error("push versturen mislukt:", status ?? "onbekend");
      }
    }));
    if (weg.length) await db.rpc("push_abonnementen_opruimen", { p_ids: weg });
  } catch (e) {
    console.error("pushmelding mislukt:", e instanceof Error ? e.message : "onbekend");
  }
}
