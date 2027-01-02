// Visit counts. Sets no cookie and stores nothing. Sends the event name, the page path, a product slug and
// the kind of site the visitor came from to /api/signal. See the privacy policy, "Counting visits".
(function () {
  "use strict";
  if (window.__ahSignal) return;
  window.__ahSignal = true;
  var nav = window.navigator || {};
  if (nav.globalPrivacyControl || nav.doNotTrack === "1" || window.doNotTrack === "1") return;

  var AI = /(^|\.)(chatgpt\.com|chat\.openai\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|copilot\.microsoft\.com|chat\.mistral\.ai|chat\.deepseek\.com|meta\.ai|grok\.com|you\.com|phind\.com)$/;
  var SEARCH = /^(google\.[a-z]{2,3}(\.[a-z]{2})?|bing\.com|duckduckgo\.com|([a-z]{2}\.)?search\.yahoo\.com|ecosia\.org|search\.brave\.com|yandex\.[a-z]{2,3}|baidu\.com|qwant\.com|startpage\.com)$/;
  var SOCIAL = /(^|\.)(linkedin\.com|lnkd\.in|x\.com|twitter\.com|t\.co|facebook\.com|instagram\.com|reddit\.com|youtube\.com|news\.ycombinator\.com|bsky\.app|threads\.net|mastodon\.social|t\.me|whatsapp\.com)$/;

  // Only the group leaves the page, never the referring address.
  function referrerGroup() {
    try {
      if (!document.referrer) return "none";
      var host = new URL(document.referrer).hostname.replace(/^www\./, "");
      if (host === location.hostname.replace(/^www\./, "")) return "internal";
      return AI.test(host) ? "ai" : SEARCH.test(host) ? "search" : SOCIAL.test(host) ? "social" : "other";
    } catch (e) {
      return "none";
    }
  }

  function productOf(el) {
    var owner = el && el.closest && el.closest("[data-product]");
    return (owner && owner.getAttribute("data-product")) || "";
  }

  function send(event, product) {
    try {
      var body = JSON.stringify({ event: event, page: location.pathname, product: product || "", referrer: referrerGroup() });
      if (nav.sendBeacon && nav.sendBeacon("/api/signal", body)) return;
      fetch("/api/signal", { method: "POST", body: body, keepalive: true }).catch(function () {});
    } catch (e) {}
  }

  // Delegated from document, because support.js re-renders what is inside <x-dc>.
  function sampleOpen(e) {
    if (e.type === "auxclick" && e.button !== 1) return;
    var link = e.target && e.target.closest && e.target.closest('[data-signal="sample_open"]');
    if (link) send("sample_open", productOf(link));
  }
  document.addEventListener("click", sampleOpen, true);
  document.addEventListener("auxclick", sampleOpen, true);

  var started = typeof WeakSet === "function" ? new WeakSet() : null;
  document.addEventListener("input", function (e) {
    var form = e.target && e.target.closest && e.target.closest("form[data-enquiry], form[data-demo-form]");
    if (!form || !started || started.has(form)) return;
    started.add(form);
    send("form_start", productOf(e.target));
  }, true);

  document.addEventListener("arithim:form-sent", function (e) {
    send("form_sent", e.detail && e.detail.product);
  });

  send("page_view", productOf(document.body));
})();
