import { describe, expect, it } from "vitest";
import { isPushEndpoint, maakPushBericht } from "./push-tekst";

describe("maakPushBericht", () => {
  it("noemt geopend of getekend in de titel", () => {
    expect(maakPushBericht("offerte_geopend", "Jan heeft de offerte geopend.", null).title).toBe("Offerte geopend");
    expect(maakPushBericht("offerte_akkoord", "Jan heeft getekend.", null).title).toBe("Offerte getekend");
  });
  it("wijst naar het project, of anders naar de meldingen", () => {
    const id = "00000000-0000-0000-0000-0000000000d1";
    expect(maakPushBericht("offerte_geopend", "x", id).url).toBe(`/projecten/${id}`);
    expect(maakPushBericht("offerte_geopend", "x", null).url).toBe("/meldingen");
    expect(maakPushBericht("offerte_geopend", "x", "https://boos.nl").url).toBe("/meldingen");
  });
  it("kapt een lange tekst af", () => {
    expect(maakPushBericht("offerte_geopend", "a".repeat(500), null).body.length).toBe(200);
  });
});

describe("isPushEndpoint", () => {
  it("laat de bekende pushdiensten toe", () => {
    for (const e of ["https://fcm.googleapis.com/fcm/send/abc", "https://updates.push.services.mozilla.com/wpush/v2/abc", "https://web.push.apple.com/QAbc", "https://db5p.notify.windows.com/?token=x"]) expect(isPushEndpoint(e)).toBe(true);
  });
  it("weigert andere adressen", () => {
    for (const e of ["http://fcm.googleapis.com/x", "https://localhost/x", "https://169.254.169.254/x", "https://fcm.googleapis.com.evil.nl/x", "https://evil.nl/fcm.googleapis.com/", "", null]) expect(isPushEndpoint(e)).toBe(false);
  });
});
