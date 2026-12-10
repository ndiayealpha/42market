/* 42 Markets — service worker for browser notifications (web push).
 * Registered only when the user turns "Notifications Web" on. It does no
 * caching: it only shows the pushes sent by apps/api and opens their page. */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let message = { title: "42 Markets", body: "", url: "/main/notifications" };
  try {
    if (event.data) message = { ...message, ...event.data.json() };
  } catch {
    if (event.data) message.body = event.data.text();
  }
  event.waitUntil(
    self.registration.showNotification(message.title, {
      body: message.body,
      icon: "/logo-mark.svg",
      badge: "/logo-mark.svg",
      tag: message.tag,
      // New orders for the shop: stays on screen until handled, and rings again for a reminder with the same tag.
      requireInteraction: message.urgent === true,
      renotify: message.urgent === true && Boolean(message.tag),
      data: { url: message.url },
      lang: "fr",
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  // Only same-site paths: a push payload can never send the user elsewhere.
  const path = typeof event.notification.data?.url === "string" && event.notification.data.url.startsWith("/") && !event.notification.data.url.startsWith("//") ? event.notification.data.url : "/main/notifications";
  const target = new URL(path, self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      for (const client of windows) {
        if (client.url === target && "focus" in client) return client.focus();
      }
      const open = windows.find((client) => "navigate" in client);
      if (open) return open.navigate(target).then((client) => client?.focus());
      return self.clients.openWindow(target);
    })
  );
});
