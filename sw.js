// BUS70 TEST: 정적 리소스만 캐시. 기사 개인정보 및 API 결과는 캐시하지 않음.
const CACHE = "soshin-ops-static-v8952-route-voice-r1";
const ASSETS = ["./driver-history.js?v=8948","./driver-history.css?v=8948","./icons/first-light-2027.png","./route-guide.js?v=8952","./route-turns.js?v=8952","./field-hub.css?v=8942","./field-inspection.js?v=8941","./field-scan.js?v=8941","./field-voice.js?v=8941","./field-sources.js?v=8941","./field-plan.js?v=8941","./field-office.js?v=8941","./field-staff.js?v=8941","./field-clock-queue.js?v=8941","./field-clock.js?v=8941","./field-hub.js?v=8941","./tap-feedback.js?v=8931", "./tap-feedback.css?v=8931", "./driver-times.js?v=8930", "./driver-times.css?v=8930", "./passenger-meter.js?v=8935", "./passenger-meter.css?v=8935", "./manager-live.css?v=8928", "./manager-dispatch-share.js?v=8927", "./manager-time-photo.js?v=8941", "./manager-photo-panel.js?v=8924", "./manager-photo-panel.css?v=8924", "./manager-print.js?v=8923", "./driver-install.js?v=8931", "./device-status.js?v=8946", "./readiness.css?v=8946", "./manager-readiness.js?v=8946", "./driver-readiness.js?v=8946", "./manager-gap-alerts.js?v=898", "./driver-journey.js?v=899", "./manager-live.js?v=8928", "./maintenance-board.js?v=895", "./maintenance-board.css?v=895", "./operations-notices.js?v=8952", "./operations-notices.css?v=894", "./", "./index.html", "./manager-replacement.js?v=8821", "./mobile-compat.js?v=823", "./accident-report.js?v=821", "./accident-report.css?v=77", "./login-korean.js", "./driver-signup.js?v=8945", "./driver-automation.js?v=8919", "./driver-recording.js?v=8913", "./driver-cockpit.js?v=8943", "./driver-headway.js?v=8935", "./driver-viewport.js?v=8913", "./driver-viewport.css?v=8935", "./road-safety.js?v=8952", "./driver-outbox.js?v=896", "./driver-ledger.js?v=78", "./manager-ocr.js?v=11", "./manifest.webmanifest", "./icons/bus70-192.png", "./icons/bus70-512.png", "./icons/bus70-180.png", "./icons/mascot-0.png", "./icons/mascot-1.png", "./icons/mascot-2.png", "./icons/mascot-3.png"];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS.map(path=>path==="./"||path==="./index.html"||path.startsWith("./manager-live.js?")?new Request(new URL(path,self.location.href),{cache:"reload"}):path))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("soshin-ops-static-") && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  // Previous pages still request the pre-office manager bundle. Only serve this release for that resource.
  const live = new URL("./manager-live.js?v=8928",self.location.href);
  if (url.pathname === live.pathname) {
    event.respondWith(caches.open(CACHE).then(async cache => {
      const hit = await cache.match(live.href);
      if (hit) return hit;
      const response = await fetch(live.href,{cache:"reload"});
      if (response.ok) await cache.put(live.href,response.clone());
      return response;
    }));
    return;
  }
  if (url.pathname.endsWith("/index.html") || url.pathname.endsWith("/")) {
    event.respondWith(fetch(event.request).catch(() => caches.match("./index.html")));
    return;
  }
  event.respondWith(caches.match(event.request).then(hit => hit || fetch(event.request)));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(list => {
    if(list.length)return list[0].focus();
    return clients.openWindow("./");
  }));
});
