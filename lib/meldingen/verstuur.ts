import { mailMeldingen } from "./mail";
import { pushMeldingen } from "./push";
import type { MeldingSoort } from "./mail-tekst";

/** Stuurt de melding van een offerte per mail én als pushbericht. De twee werken los van elkaar: mislukt de ene, dan gaat de andere gewoon door. */
export async function meldingenVersturen(token: string, soort: MeldingSoort): Promise<void> {
  await Promise.allSettled([mailMeldingen(token, soort), pushMeldingen(token, soort)]);
}
