/* Usage statistics of the swissEO Browser with Plausible (README, Usage statistics), shared by the app and the help page.

   Only the production address counts: the Plausible script carries its domain, so every other copy (integration,
   localhost, file://) would end up in the same numbers. Elsewhere nothing is loaded and the functions do nothing.

   window.swisseoStats
     page(path)           the view on screen as a virtual page, e.g. "/forest/vhi"; the first one counts at once, a later
                          one when it differs and stays for DWELL ms (clicking through the layers counts the last)
     event(name, opts)    an action; opts.once: at most once per load of the page; opts.auto: not an action of the
                          visitor (the language), so it does not change the bounce rate

   Never sent: the address of the page. The permalink holds the map centre and the area of interest, so every request
   gets the virtual page instead, and `clean` removes whatever is not a campaign parameter, also from the referrer. */
(function () {
  "use strict";
  var HOST = "swisseobrowser.swisstopo.admin.ch";
  var SRC = "https://plausible.io/js/pa-4xCWCsqlWA_2-JydJCgeD.js";
  var DWELL = 2000, FALLBACK = 10000;
  if (location.hostname !== HOST) {
    window.swisseoStats = { page: function () {}, event: function () {} };
    return;
  }

  /* the campaign parameters Plausible reads; taken now, because the app rewrites its address when it has started */
  var KEEP = ["ref", "source", "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
  function campaign(search) {
    var all = new URLSearchParams(search), out = new URLSearchParams();
    KEEP.forEach(function (k) { if (all.has(k)) out.set(k, all.get(k)); });
    var s = out.toString();
    return s ? "?" + s : "";
  }
  var start = new URLSearchParams(location.search), query = campaign(location.search);
  var nav = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
  /* opened with a view in the address: a shared link or a bookmark, but not a reload */
  var viaLink = (start.has("layerId") || start.has("center")) && (!nav || nav.type === "navigate");

  function clean(url, withCampaign) {
    try { var u = new URL(url); return u.origin + u.pathname + (withCampaign ? campaign(u.search) : ""); }
    catch (e) { return null; }
  }

  /* the snippet of Plausible: calls made before the script has loaded are queued */
  window.plausible = window.plausible || function () { (plausible.q = plausible.q || []).push(arguments); };
  plausible.init = plausible.init || function (i) { plausible.o = i || {}; };
  plausible.init({
    autoCapturePageviews: false,
    outboundLinks: false,        // the links to the GitHub issue forms contain the permalink
    fileDownloads: false,
    formSubmissions: false,
    logging: false,
    transformRequest: function (p) {
      p.u = clean(p.u, true) || location.origin + "/";
      p.r = p.r ? clean(p.r, false) : null;
      return p;
    }
  });
  var s = document.createElement("script");
  s.async = true;
  s.src = SRC;
  document.head.appendChild(s);

  var current = null, waiting = null, timer = null, sent = {};
  function send(name, opts) {
    plausible(name, Object.assign({ url: location.origin + current + query }, opts));
  }
  function show(path) {
    clearTimeout(timer);
    waiting = null;
    if (path === current) return;
    var first = current === null;
    current = path;
    send("pageview");
    if (first && viaLink) event("Entry: Shared link", { once: true, auto: true });
  }
  function page(path) {
    if (current === null) { show(path); return; }
    if (path === (waiting || current)) return;
    clearTimeout(timer);
    waiting = path === current ? null : path;
    if (waiting) timer = setTimeout(function () { show(path); }, DWELL);
  }
  function event(name, opts) {
    opts = opts || {};
    if (opts.once && sent[name]) return;
    sent[name] = true;
    if (waiting) show(waiting);                       // the action belongs to the layer on screen
    if (current === null) show("/");
    send(name, opts.auto ? { interactive: false } : null);
  }
  window.swisseoStats = { page: page, event: event };

  /* A visit also counts when the app does not start (no WebGL, a visitor who leaves early), but not a tab that was
     opened in the background and never looked at. */
  setTimeout(function () {
    var go = function () {
      if (document.visibilityState === "hidden") return;
      document.removeEventListener("visibilitychange", go);
      if (current === null) show("/");
    };
    document.addEventListener("visibilitychange", go);
    go();
  }, FALLBACK);
})();
