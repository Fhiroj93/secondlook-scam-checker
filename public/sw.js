// Receives content shared from other apps. It is handed to the page inside the browser and never sent to the server.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "POST" || url.pathname !== "/share") return;
  e.respondWith((async () => {
    const form = await e.request.formData();
    const image = form.get("image");
    if (image && image.size) {
      const cache = await caches.open("shared");
      await cache.put("/shared-image", new Response(image, { headers: { "content-type": image.type } }));
      return Response.redirect("/#shared-image", 303);
    }
    const text = [form.get("title"), form.get("text"), form.get("url")].filter(Boolean).join("\n");
    return Response.redirect("/#text=" + encodeURIComponent(text), 303);
  })());
});
