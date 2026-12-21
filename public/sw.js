// Service worker van KernCRM: toont pushberichten (offerte geopend of getekend) en opent het project bij een tik.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch { d = {}; }
  const titel = typeof d.title === "string" && d.title ? d.title : "KernCRM";
  event.waitUntil(self.registration.showNotification(titel, {
    body: typeof d.body === "string" ? d.body : "",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag: typeof d.tag === "string" ? d.tag : undefined,
    data: { url: typeof d.url === "string" && d.url.startsWith("/") && !d.url.startsWith("//") ? d.url : "/meldingen" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/meldingen";
  event.waitUntil((async () => {
    const lijst = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of lijst) {
      if ("focus" in c) { await c.focus(); if ("navigate" in c) { try { await c.navigate(url); } catch { /* ander venster */ } } return; }
    }
    await self.clients.openWindow(url);
  })());
});
