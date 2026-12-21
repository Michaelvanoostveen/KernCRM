"use server";

import { redirect } from "next/navigation";
import { maakServerClient } from "@/lib/supabase/server";

/** Markeert alle ongelezen meldingen van de ingelogde gebruiker als gelezen. */
export async function allesGelezen() {
  const supabase = await maakServerClient();
  const { error } = await supabase.rpc("meldingen_gelezen", { p_ids: null });
  if (error) console.error("meldingen markeren mislukt:", error.code, error.message);
  redirect("/meldingen");
}

/** Zet de e-mail bij een nieuwe melding aan of uit voor de ingelogde gebruiker (standaard aan). */
export async function zetMeldingMail(formData: FormData) {
  const supabase = await maakServerClient();
  const { data: lid } = await supabase.from("tenant_leden").select("tenant_id").limit(1).maybeSingle();
  if (lid) {
    const aan = formData.get("aan") === "ja";
    const { error } = await supabase.from("gebruiker_voorkeuren")
      .upsert({ tenant_id: lid.tenant_id, sleutel: "melding_mail", waarde: aan, bijgewerkt: new Date().toISOString() }, { onConflict: "user_id,tenant_id,sleutel" });
    if (error) console.error("voorkeur melding_mail:", error.code, error.message);
  }
  redirect("/meldingen");
}

import { isPushEndpoint } from "@/lib/meldingen/push-tekst";

/** Bewaart het pushabonnement van dit apparaat voor de ingelogde gebruiker. */
export async function bewaarPushAbonnement(abonnement: { endpoint: string; p256dh: string; auth: string; apparaat?: string }): Promise<{ ok: boolean }> {
  if (!isPushEndpoint(abonnement?.endpoint) || typeof abonnement.p256dh !== "string" || typeof abonnement.auth !== "string") return { ok: false };
  const supabase = await maakServerClient();
  const { data, error } = await supabase.rpc("push_abonnement_opslaan", { p_endpoint: abonnement.endpoint, p_p256dh: abonnement.p256dh, p_auth: abonnement.auth, p_apparaat: abonnement.apparaat ?? null });
  if (error) console.error("push abonnement opslaan mislukt:", error.code, error.message);
  return { ok: !error && (data as { ok?: boolean } | null)?.ok === true };
}

/** Haalt het pushabonnement van dit apparaat weg. */
export async function verwijderPushAbonnement(endpoint: string): Promise<{ ok: boolean }> {
  if (!isPushEndpoint(endpoint)) return { ok: false };
  const supabase = await maakServerClient();
  const { error } = await supabase.rpc("push_abonnement_verwijderen", { p_endpoint: endpoint });
  return { ok: !error };
}
