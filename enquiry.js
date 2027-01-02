// Every enquiry form on arithim.com: <form data-enquiry data-path="..." data-product="...">, sent to /api/contact.
// Pages are re-rendered by support.js after load, so listeners sit on document and each form is set up when it appears.
(function () {
  'use strict';
  var SITEKEY = '0x4AAAAAAFddwijZvXOLiEH1';
  var ACTION = 'contact-form';
  var EMAIL_US = ' You can also email hello@arithim.com.';
  var REPLY = 'Tarun, who runs Arithim, will reply within one working day.';
  var seen = new WeakSet(), widgets = new WeakMap(), busy = new WeakSet();

  function all(root, sel) { return Array.prototype.slice.call(root.querySelectorAll(sel)); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  function errorBox(form) { return form.querySelector('[data-enquiry-err]'); }
  function showError(form, msg) { var b = errorBox(form); if (b) b.textContent = msg; }

  /* ---- human check ---- */
  function loadTurnstile() {
    if (window.turnstile || document.getElementById('cf-ts-api')) return;
    var s = el('script');
    s.id = 'cf-ts-api'; s.async = true;
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.onerror = function () { s.remove(); };
    document.head.appendChild(s);
  }
  function renderTurnstile(form, tries) {
    var slot = form.querySelector('[data-turnstile]');
    if (!slot || widgets.has(form) || !form.isConnected) return;
    if (window.turnstile) {
      try {
        widgets.set(form, window.turnstile.render(slot, {
          sitekey: SITEKEY, action: ACTION,
          size: slot.clientWidth < 300 ? 'compact' : 'flexible', // the widget is at least 300px wide otherwise
          theme: document.documentElement.getAttribute('data-mode') || 'auto',
          'error-callback': function () { showError(form, 'The human check could not run in this browser.' + EMAIL_US); }
        }));
        return;
      } catch (e) { console.error('turnstile render failed', e); }
    }
    if (tries > 0) setTimeout(function () { renderTurnstile(form, tries - 1); }, 250);
    else showError(form, 'The human check did not load.' + EMAIL_US);
  }
  function startCheck(form) {
    if (form.__enqStarted) return;
    form.__enqStarted = true;
    loadTurnstile();
    renderTurnstile(form, 48);
  }
  function resetCheck(form) {
    if (window.turnstile && widgets.has(form)) { try { window.turnstile.reset(widgets.get(form)); } catch (e) { /* nothing to reset */ } }
  }

  /* ---- choices that change the form ---- */
  function valueOf(form, name) {
    var c = form.querySelector('input[type="radio"][name="' + name + '"]:checked') || form.querySelector('select[name="' + name + '"]');
    return c ? c.value : '';
  }
  // data-when="name=a|b": the block shows, and its fields are sent, only while that control has one of those values.
  function applyChoices(form) {
    all(form, '[data-when]').forEach(function (block) {
      var rule = block.getAttribute('data-when').split('=');
      var on = rule[1].split('|').indexOf(valueOf(form, rule[0])) !== -1;
      block.hidden = !on;
      all(block, 'input, select, textarea').forEach(function (f) { f.disabled = !on; });
    });
    var topic = form.querySelector('select[name="topic"]');
    if (topic) {
      var o = topic.options[topic.selectedIndex];
      form.setAttribute('data-path', o.getAttribute('data-path') || 'general');
      var label = form.querySelector('[data-topic-label]');
      if (label) label.textContent = o.getAttribute('data-label') || label.getAttribute('data-topic-label');
      var org = form.querySelector('[name="company"]'), optional = o.getAttribute('data-company') === 'optional';
      if (org) org.required = !optional;
      var mark = form.querySelector('[data-company-optional]');
      if (mark) mark.hidden = !optional;
    }
  }
  function choose(form, name, value) {
    var radio = form.querySelector('input[type="radio"][name="' + name + '"][value="' + value + '"]');
    var select = form.querySelector('select[name="' + name + '"]');
    if (radio) radio.checked = true; else if (select) select.value = value;
    applyChoices(form);
  }

  // contact.html?topic=<key>, the older ?product=<slug>, and ?want=full on the portfolio screen.
  function fromAddress(form) {
    var q = new URLSearchParams(location.search);
    var want = q.get('want');
    if (want && form.querySelector('input[name="want"][value="' + want.replace(/[^a-z]/g, '') + '"]')) choose(form, 'want', want);
    var select = form.querySelector('select[name="topic"]');
    if (!select) return;
    var options = all(select, 'option'), topic = q.get('topic'), product = (q.get('product') || '').replace(/[^a-z0-9-]/g, '');
    var pick = options.filter(function (o) { return o.value === topic; })[0];
    var byProduct = product && options.filter(function (o) { return (o.getAttribute('data-products') || '').split(' ').indexOf(product) !== -1; })[0];
    if (byProduct) {
      form.setAttribute('data-product', product);
      if (!pick) pick = byProduct;
    }
    select.value = pick ? pick.value : select.getAttribute('data-default');
  }

  function setUp(form) {
    seen.add(form);
    var checked = form.querySelector('input[type="radio"][data-default]');
    if (checked) checked.checked = true;
    fromAddress(form);
    applyChoices(form);
    if (window.IntersectionObserver) {
      var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); startCheck(form); } }, { rootMargin: '800px' });
      io.observe(form);
    } else startCheck(form);
    // The browser tried to scroll to the address's #part before the page had been rendered.
    var id = location.hash.slice(1), target = id && document.getElementById(id);
    if (target && (target.contains(form) || form.contains(target))) setTimeout(function () { target.scrollIntoView(); }, 60);
  }

  var queued = false;
  function scan() {
    queued = false;
    all(document, 'form[data-enquiry]').forEach(function (f) { if (!seen.has(f) && !f.closest('x-dc')) setUp(f); });
  }
  function queueScan() { if (!queued) { queued = true; setTimeout(scan, 30); } }

  /* ---- sending ---- */
  function friendly(status, message) {
    if (status === 403) return 'The human check did not pass. Please try it again and resend.';
    if (status === 429 || status === 413) return 'Too many requests just now. Please try again in a few minutes.';
    if (!message) return 'We could not send your request just now.';
    message = message.charAt(0).toUpperCase() + message.slice(1);
    return /[.!?]$/.test(message) ? message : message + '.';
  }

  function finished(form) {
    var done = el('div', 'enq-done');
    done.setAttribute('role', 'status');
    done.setAttribute('tabindex', '-1');
    done.appendChild(el('h3', 'ah-subhead', 'Thank you. Your request is in.'));
    done.appendChild(el('p', 'enq-note', REPLY));
    var extra = form.getAttribute('data-done');
    if (extra) done.appendChild(el('p', 'enq-note', extra));
    form.hidden = true;
    form.parentNode.insertBefore(done, form.nextSibling);
    done.focus();
  }

  async function send(form) {
    if (busy.has(form)) return;
    startCheck(form);
    var data = new FormData(form);
    if (!data.get('cf-turnstile-response')) { showError(form, 'Please complete the human check first.'); return; }
    var path = form.getAttribute('data-path') || 'general', product = form.getAttribute('data-product') || '';
    data.set('path', path);
    data.set('product', product);
    var button = form.querySelector('button[type="submit"]'), face = button.querySelector('.ah-btn-face') || button, label = face.textContent;
    var fail = function (msg) { showError(form, msg); resetCheck(form); };
    busy.add(form); showError(form, ''); face.textContent = 'Sending…'; button.setAttribute('aria-disabled', 'true');
    try {
      var res = await fetch('/api/contact', { method: 'POST', body: data });
      if (res.ok) {
        finished(form);
        document.dispatchEvent(new CustomEvent('arithim:form-sent', { detail: { path: path, product: product } }));
      } else {
        var message = '';
        try { message = (await res.json()).error || ''; } catch (e) { /* not JSON */ }
        var text = friendly(res.status, message);
        fail(text.indexOf('hello@arithim.com') === -1 ? text + EMAIL_US : text);
      }
    } catch (e) {
      fail('We could not reach the server. Check your connection.' + EMAIL_US);
    }
    busy.delete(form); face.textContent = label; button.removeAttribute('aria-disabled');
  }

  document.addEventListener('submit', function (e) {
    var form = e.target.closest && e.target.closest('form[data-enquiry]');
    if (!form) return;
    e.preventDefault();
    send(form);
  });
  document.addEventListener('focusin', function (e) {
    var form = e.target.closest && e.target.closest('form[data-enquiry]');
    if (form) startCheck(form);
  });
  document.addEventListener('change', function (e) {
    var form = e.target.closest && e.target.closest('form[data-enquiry]');
    if (!form) return;
    if (e.target.name === 'topic') form.setAttribute('data-product', '');
    applyChoices(form);
  });
  // A link that chooses for you: <a href="#enquire" data-pick="want=full">.
  document.addEventListener('click', function (e) {
    var link = e.target.closest && e.target.closest('a[data-pick]');
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    var pick = link.getAttribute('data-pick').split('=');
    var form = all(document, 'form[data-enquiry]').filter(function (f) { return f.querySelector('[name="' + pick[0] + '"]'); })[0];
    if (!form) return;
    e.preventDefault();
    choose(form, pick[0], pick[1]);
    form.scrollIntoView();
    var field = form.querySelector('[name="name"]');
    if (field) field.focus({ preventScroll: true });
  });

  function start() {
    new MutationObserver(queueScan).observe(document.body, { childList: true, subtree: true });
    queueScan();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
