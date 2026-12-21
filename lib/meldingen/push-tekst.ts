import type { MeldingSoort } from "./mail-tekst";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** De inhoud van het pushbericht. De link is altijd een pad binnen het CRM (nooit een volledig adres), zodat een bericht nergens anders heen kan wijzen. */
export function maakPushBericht(soort: MeldingSoort, tekst: string, projectId: string | null | undefined) {
  return {
    title: soort === "offerte_akkoord" ? "Offerte getekend" : "Offerte geopend",
    body: tekst.trim().slice(0, 200),
    url: projectId && UUID.test(projectId) ? `/projecten/${projectId}` : "/meldingen",
    tag: `offerte-${soort}-${projectId ?? ""}`,
  };
}

/** Alleen de bekende pushdiensten van Chrome/Android, Firefox, Edge en Safari. Voorkomt dat de server een willekeurig adres aanroept; dezelfde controle staat in de database. */
const PUSH_DIENST = /^https:\/\/(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com|web\.push\.apple\.com|[a-z0-9.-]+\.push\.apple\.com)\//;
export const isPushEndpoint = (e: unknown): e is string => typeof e === "string" && e.length <= 1000 && PUSH_DIENST.test(e);
