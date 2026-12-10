/*!
 * Dark Pattern Killer - detection engine (classic script, no build step).
 * Exposes global `DarkPatternKiller`; also `module.exports` under Node.
 *
 * Layer 1 (pure, Node-testable): text classifiers, colour math, scoring.
 * Layer 2 (DOM): scanning, defusing, badges, throttled MutationObserver.
 */
(function (root, factory) {
  'use strict';
  var api = factory(root);
  if (typeof module === 'object' && module && module.exports) module.exports = api;
  if (root && typeof root === 'object') root.DarkPatternKiller = api;
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function (root) {
  'use strict';

  /* ===================================================================
   * Layer 1: pure text / colour / scoring
   * =================================================================== */

  function norm(t) {
    return String(t == null ? '' : t)
      .replace(/[‘’ʼ′]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/ /g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function low(t) { return norm(t).toLowerCase(); }

  var RX = {
    urgency: /\b(hurry|offer ends?|ends (in|soon|tonight|today|at midnight)|sale ends?|deal ends?|expires? (in|soon|today|tonight)|expiring soon|last chance|limited[- ]time|today only|only today|act (now|fast)|don'?t miss (out|this)|before it'?s gone|while (stocks?|supplies) last|time is running out|price (goes|will go) up|reserved for( the next)? \d|going fast)\b/,
    timerContext: /\b(ends?|ending|expires?|left|remaining|hurry|offer|deal|sale|reserved|countdown|only|limited)\b/,
    timeColon: /(?<![\d:.])(\d{1,2})\s*:\s*([0-5]\d)(?:\s*:\s*([0-5]\d))?(?![\d:])/,
    timeUnits: /(?<![\w.])(?:(\d{1,3})\s*d(?:ays?)?\s*,?\s*)?(\d{1,2})\s*h(?:rs?|ours?)?\s*,?\s*:?\s*(\d{1,2})\s*m(?:in(?:ute)?s?)?(?:\s*,?\s*:?\s*(\d{1,2})\s*s(?:ec(?:ond)?s?)?)?\b/,
    timeMS: /(?<![\w.])(\d{1,2})\s*m(?:in(?:ute)?s?)?\s*,?\s*(\d{1,2})\s*s(?:ec(?:ond)?s?)?\b/,
    scarcity: /\b(only|just) \d+ (?:\w+ ){0,2}(left|remaining|in stock)\b|\b\d+ (?:\w+ )?(left|remaining) in stock\b|\b(only|just) a (few|handful)( \w+)? left\b|\blow (in )?stock\b|\balmost (gone|sold out)\b|\bselling (out )?fast\b|\bin high demand\b|\blast (one|few|\d+) (left|remaining|in stock)\b/,
    social: /\b\d[\d,]* (?:other )?(people|others|shoppers|customers|users|visitors|travell?ers|buyers|guests)\b[^.]{0,20}\b(viewing|looking at|watching|browsing|considering|bought|purchased|ordered|booked)\b|\b\d[\d,]* (bought|sold|purchased|ordered|booked)\b[^.]{0,20}\b(last|past|today|hour|hours|minutes?|24h)\b|\bin \d+ (carts|baskets|bags)\b|\bjust (bought|purchased|ordered|booked)\b|\b\d+ (are|is) (viewing|looking|watching)\b/,
    neutralDecline: /^(i'?m good|i'?m fine|i'?m (ok|okay|all set)|i'?ll pass|i will pass|maybe later|not now|i'?ll do it later)[.!]?$/,
    firstPerson: /\b(i|i'm|i'd|i'll|i've|me|my|myself)\b/,
    shameStart: /^i('m| am|'d| would| don'?t| do not| prefer| like| love| hate| enjoy| want| will|'ll| rather| refuse)\b/,
    shameCue: /\b(rather|don'?t|do not|hate|enjoy|prefer|never|miss|full price|refuse|boring|ugly|uninformed|lose|losing|overpay|paying more|not interested)\b/,
    shameAnywhere: /\b(i don'?t (want|like|need|care)|i('d| would) rather|i prefer (to )?pay|i'?m not interested in (saving|deals|discounts|free|better)|i (like|love|enjoy) (paying|missing|overpaying))\b/,
    decline: /^(no|nope|nah|not now|cancel|decline|skip|dismiss|close|maybe later|later|reject|continue without|i'?ll pass|unsubscribe|opt out|remind me later|not interested|x|×|✕)\b/,
    cancel: /\b(unsubscribe|cancel (my |your |the )?(subscription|membership|plan|trial|account|order|auto-?renew(al)?)|opt[- ]out|close (my |your )?account|delete (my |your )?account|end (my |your )?(subscription|membership|plan)|turn off auto-?renew(al)?|stop (my )?subscription)\b/,
    optIn: /\b(newsletters?|marketing|promotions?|promotional|special offers|offers|partners?|third[- ]part(y|ies)|insurance|protection|warranty|donat(e|ion)|charity|round[- ]up|share my (data|details|info|information|email)|sms|text messages|subscribe|mailing list|personali[sz]ed ads)\b/,
    negation: /\b(not|no|never|none|without|unless|uncheck(ed)?|unsubscribe|unselect|deselect|decline|opt[- ]out|don'?t|doesn'?t|won'?t|can'?t|isn'?t|aren'?t|wouldn'?t|didn'?t)\b/g,
    consentVerb: /\b(receive|wish|want|like|email|emails|send|contact|newsletters?|offers|marketing|subscribe|mail|updates|share|notify|communications?|hear)\b/,
    fee: /\b(service|convenience|processing|handling|booking|admin|administrative|administration|platform|resort|facility|small[- ]order|payment|transaction|regulatory|card|checkout|packaging)\s+(fee|charge|surcharge)s?\b|\bhandling\b|\bsurcharge\b/,
    noFee: /\b(no|zero|free|without|waived)\b[^.]{0,20}\b(fee|fees|charge|charges|handling|surcharge)\b|\b(fee|fees|handling)\b[^.]{0,8}\b(waived|free|included)\b/,
    trial: /\b(free trial|trial period|\d+[- ]day (free )?trial|try (it )?(free|for free)|free for \d+ (days?|weeks?|months?))\b|\$0(\.00)? (today|now|due)/,
    autoCharge: /\b(will be (charged|billed)|auto(matically)?[- ]?renew(s|al|ing)?|renews? automatically|automatically (charged|billed|renews?|converts?)|billed (automatically|monthly|annually|yearly)|recurring (charge|payment|billing)|unless you cancel|until you cancel|until cancell?ed)\b|then \$\d/,
    sneak: /\b(insurance|protection( plan)?|warranty|care ?plan|care\+|donation|donate|charity|round[- ]up|gift wrap(ping)?|priority (handling|processing)|express (handling|processing)|add-?on|magazine|carbon offset)\b/,
    nag: /\b(subscribe|sign ?up|newsletter|join|register|create an account|\d+ ?% off|unlock|discount|don'?t miss|exclusive|vip|download (our|the) app|enable notifications|turn on notifications)\b/
  };

  function isUrgency(text) { var t = low(text); return t.length > 0 && t.length <= 240 && RX.urgency.test(t); }
  function hasTimePattern(text) { var t = low(text); return RX.timeUnits.test(t) || RX.timeMS.test(t) || RX.timeColon.test(t); }
  function parseDuration(text) {
    var t = low(text), m;
    if ((m = t.match(RX.timeUnits))) return (+(m[1] || 0)) * 86400 + (+m[2]) * 3600 + (+m[3]) * 60 + (+(m[4] || 0));
    if ((m = t.match(RX.timeMS))) return (+m[1]) * 60 + (+m[2]);
    if ((m = t.match(RX.timeColon))) return m[3] != null ? (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) : (+m[1]) * 60 + (+m[2]);
    return null;
  }
  /** True when the value counted down between two samples of the same element. */
  function isCountdownTick(prevText, nextText) {
    var a = parseDuration(prevText), b = parseDuration(nextText);
    return a != null && b != null && b < a;
  }
  /** Countdown-looking text: time pattern + urgency context in the text or its surroundings. */
  function isTimerText(text, contextText) {
    var t = low(text);
    if (!t || t.length > 80 || !hasTimePattern(t)) return false;
    return RX.timerContext.test(t) || RX.timerContext.test(low(contextText || '').slice(0, 240));
  }
  function isScarcity(text) { var t = low(text); return t.length <= 240 && RX.scarcity.test(t); }
  function isSocialProof(text) { var t = low(text); return t.length <= 240 && RX.social.test(t); }
  function isConfirmshaming(text) {
    var t = low(text).replace(/^["'(\[\s]+/, '');
    if (!t || t.length > 140) return false;
    var m = t.match(/^(no|nope|nah|not)\b[\s,.!—–-]*(thanks|thank you|thx)?[\s,.!—–-]*/);
    if (m) {
      var rest = t.slice(m[0].length).trim();
      if (!rest || rest.length < 4 || RX.neutralDecline.test(rest)) return false;
      return RX.firstPerson.test(rest);
    }
    if (RX.neutralDecline.test(t)) return false;
    if (RX.shameStart.test(t)) return RX.shameCue.test(t);
    return RX.shameAnywhere.test(t);
  }
  function isDeclineText(text) { var t = low(text); return t.length > 0 && t.length <= 90 && (RX.decline.test(t) || isConfirmshaming(t)); }
  function isCancelText(text) { var t = low(text); return t.length > 0 && t.length <= 90 && RX.cancel.test(t); }
  function isOptInLabel(text) { return RX.optIn.test(low(text)); }
  function countNegations(text) { var m = low(text).match(RX.negation); return m ? m.length : 0; }
  function isDoubleNegative(text) { var t = low(text); return countNegations(t) >= 2 && RX.consentVerb.test(t); }
  /** Pure checkbox classifier: returns category keys for a checkbox label + checked state. */
  function classifyCheckbox(label, checked) {
    var out = [];
    if (checked && isOptInLabel(label)) out.push('prechecked');
    if (isDoubleNegative(label)) out.push('trick-question');
    return out;
  }
  function isHiddenFee(text) { var t = low(text); return t.length > 0 && t.length <= 160 && RX.fee.test(t) && !RX.noFee.test(t); }
  function isAutoCharge(text) { return RX.autoCharge.test(low(text)); }
  function mentionsTrial(text) { return RX.trial.test(low(text)); }
  function isForcedContinuity(text) { var t = low(text); return RX.trial.test(t) && RX.autoCharge.test(t); }
  function isSneakItem(text) { return RX.sneak.test(low(text)); }
  function isNagText(text) { return RX.nag.test(low(text)); }

  /* ---------- colour ---------- */
  function parseColor(str) {
    if (!str) return null;
    var s = String(str).trim().toLowerCase(), m;
    if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
    if ((m = s.match(/^#([0-9a-f]{3,8})$/))) {
      var h = m[1];
      if (h.length === 3 || h.length === 4) h = h.split('').map(function (c) { return c + c; }).join('');
      return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1 };
    }
    if ((m = s.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/))) {
      var a = m[4] == null ? 1 : (m[4].slice(-1) === '%' ? parseFloat(m[4]) / 100 : parseFloat(m[4]));
      return { r: +m[1], g: +m[2], b: +m[3], a: a };
    }
    if (s === 'white') return { r: 255, g: 255, b: 255, a: 1 };
    if (s === 'black') return { r: 0, g: 0, b: 0, a: 1 };
    return null;
  }
  function blend(top, bottom) {
    var a = top.a == null ? 1 : top.a;
    return { r: top.r * a + bottom.r * (1 - a), g: top.g * a + bottom.g * (1 - a), b: top.b * a + bottom.b * (1 - a), a: 1 };
  }
  function luminance(c) {
    function ch(v) { v = v / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
  }
  /** WCAG 2.x contrast ratio between two colours (strings or {r,g,b}). 1..21 */
  function contrastRatio(fg, bg) {
    var a = typeof fg === 'string' ? parseColor(fg) : fg, b = typeof bg === 'string' ? parseColor(bg) : bg;
    if (!a || !b) return 21;
    var white = { r: 255, g: 255, b: 255, a: 1 };
    if (b.a != null && b.a < 1) b = blend(b, white);
    if (a.a != null && a.a < 1) a = blend(a, b);
    var l1 = luminance(a), l2 = luminance(b);
    var hi = Math.max(l1, l2), lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  }

  /* ---------- categories & scoring ---------- */
  var CATEGORIES = {
    'fake-urgency': { label: 'Fake urgency', weight: 12 },
    'fake-scarcity': { label: 'Fake scarcity / social proof', weight: 9 },
    'confirmshaming': { label: 'Confirmshaming', weight: 12 },
    'prechecked': { label: 'Pre-checked opt-in', weight: 14 },
    'sneaking': { label: 'Sneak into basket', weight: 20 },
    'hidden-costs': { label: 'Hidden costs', weight: 15 },
    'trick-question': { label: 'Trick question', weight: 14 },
    'visual-interference': { label: 'Visual interference', weight: 10 },
    'obstruction': { label: 'Obstruction (roach motel)', weight: 18 },
    'forced-continuity': { label: 'Forced continuity', weight: 16 },
    'nagging': { label: 'Nagging', weight: 9 }
  };
  var GRADES = [
    { max: 14, label: 'Honest', tone: 'good' },
    { max: 39, label: 'Pushy', tone: 'mild' },
    { max: 69, label: 'Manipulative', tone: 'bad' },
    { max: 100, label: 'Predatory', tone: 'worst' }
  ];
  function gradeFor(score) {
    for (var i = 0; i < GRADES.length; i++) if (score <= GRADES[i].max) return GRADES[i].label;
    return 'Predatory';
  }
  /**
   * Score 0..100. Within a category, repeated findings have diminishing weight
   * (1, 1/2, 1/4, ...) so one noisy pattern can't max the score alone.
   */
  function computeScore(findings) {
    var by = {};
    (findings || []).forEach(function (f) {
      var w = typeof f.severity === 'number' ? f.severity : ((CATEGORIES[f.category] || {}).weight || 5);
      (by[f.category] = by[f.category] || []).push(w);
    });
    var total = 0;
    Object.keys(by).forEach(function (k) {
      by[k].sort(function (a, b) { return b - a; }).forEach(function (w, i) { total += w * Math.pow(0.5, i); });
    });
    var score = Math.max(0, Math.min(100, Math.round(total)));
    return { score: score, grade: gradeFor(score) };
  }

  var EXPLAIN = {
    timer: 'This countdown pressures you to decide fast. Timers like this often reset on reload and are not tied to a real deadline.',
    urgency: 'Urgent wording ("hurry", "offer ends") pushes a rushed decision. The deadline is rarely verifiable.',
    scarcity: 'A low-stock claim makes the item feel scarce so you buy now. The site gives no way to check the number.',
    social: 'Activity claims ("27 people viewing") create pressure through other shoppers. They are unverifiable and often invented.',
    confirmshaming: 'The decline option is worded to make you feel guilty or foolish for saying no. Rewritten to a neutral "No thanks".',
    prechecked: 'This opt-in was ticked for you. Silence is not consent, so it has been unticked.',
    sneaking: 'This item was put in your basket for you. Check whether you actually want to pay for it.',
    fee: 'A fee that only appears near checkout makes the real price higher than the advertised one.',
    trick: 'The wording uses double negatives, so it is hard to tell what ticking the box actually does.',
    visual: 'The way to decline is made hard to see. It has been restyled to be as visible as the accept option.',
    obstruction: 'A way to cancel or unsubscribe exists but is hidden from view, so leaving is harder than joining. Revealed here.',
    continuity: 'A "free" trial quietly turns into a paid plan that renews automatically, and the charge is in small print.',
    nagging: 'A popup covers the page to push a sign-up before you can keep browsing. It has been dismissed.'
  };

  /* ===================================================================
   * Layer 2: DOM scanning and defusing
   * =================================================================== */

  var hasDOM = typeof document !== 'undefined' && typeof window !== 'undefined' && typeof MutationObserver !== 'undefined';
  var UI = 'data-dpk-ui';
  var THROTTLE_MS = 1000;
  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEMPLATE: 1, SVG: 1, svg: 1, HEAD: 1, IFRAME: 1, CANVAS: 1 };
  var CLICKABLE = 'a,button,[role="button"],[role="link"],input[type="button"],input[type="submit"],[onclick],[class*="decline" i],[class*="dismiss" i],[class*="no-thanks" i],[class*="nothanks" i]';
  var CART_SEL = '[class*="cart" i],[id*="cart" i],[class*="basket" i],[id*="basket" i],[class*="shopping-bag" i],[class*="order-summary" i],[id*="order-summary" i],[data-cart]';
  var CART_ITEM_SEL = 'li,tr,[role="listitem"],[class*="line-item" i],[class*="lineitem" i],[class*="cart-item" i],[class*="cart__item" i],[class*="basket-item" i],[class*="item-row" i],[data-line-item]';
  var PREADDED_SEL = '[data-pre-added],[data-preadded],[data-auto-added],[data-sneaked],[data-added-by]:not([data-added-by="user"])';
  var CHECKOUT_SEL = '[class*="cart" i],[id*="cart" i],[class*="checkout" i],[id*="checkout" i],[class*="total" i],[id*="total" i],[class*="summary" i],[id*="summary" i],[class*="basket" i],[class*="payment" i],[class*="price" i]';
  var NAG_SEL = '[role="dialog"],[role="alertdialog"],[aria-modal="true"],dialog[open],[class*="modal" i],[id*="modal" i],[class*="popup" i],[id*="popup" i],[class*="overlay" i],[id*="overlay" i],[class*="lightbox" i],[class*="interstitial" i]';

  var state = {
    findings: [], seen: null, defuse: false, observer: null, timer: null, lastRun: 0,
    timerLast: null, onUpdate: null, running: false, nextId: 1, stagger: 0, pending: [], chipstack: null, lastSig: ''
  };
  if (hasDOM) { state.seen = new WeakMap(); state.timerLast = new WeakMap(); }

  function isOurs(node) {
    var el = node && (node.nodeType === 1 ? node : node.parentElement);
    return !!(el && el.closest && el.closest('[' + UI + ']'));
  }
  function textOf(el) {
    if (!el) return '';
    if (el.tagName === 'INPUT') return norm(el.value || el.getAttribute('aria-label') || '');
    var out = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) {
      var p = n.parentElement;
      if (p && p !== el && p.closest('[' + UI + '],script,style,noscript,template')) continue;
      out.push(n.nodeValue);
    }
    return norm(out.join(' '));
  }
  function allElements(rootEl) {
    var list = [];
    var w = document.createTreeWalker(rootEl, NodeFilter.SHOW_ELEMENT, {
      acceptNode: function (n) {
        if (n.hasAttribute(UI) || SKIP_TAGS[n.tagName]) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var n; while ((n = w.nextNode())) list.push(n);
    return list;
  }
  function qsa(rootEl, sel) {
    try { return Array.prototype.slice.call(rootEl.querySelectorAll(sel)).filter(function (e) { return !isOurs(e); }); }
    catch (e) { return []; }
  }
  function deepest(list) { return list.filter(function (a) { return !list.some(function (b) { return b !== a && a.contains(b); }); }); }
  function outermost(list) { return list.filter(function (a) { return !list.some(function (b) { return b !== a && b.contains(a); }); }); }
  function cs(el) { return window.getComputedStyle(el); }
  function fontSize(el) { return parseFloat(cs(el).fontSize) || 16; }

  function hiddenReason(el) {
    var cur = el, op = 1, first = true;
    while (cur && cur.nodeType === 1 && cur !== document.documentElement) {
      var s = cs(cur);
      if (s.display === 'none') return first ? 'display: none' : 'inside a display: none container';
      if (first && (s.visibility === 'hidden' || s.visibility === 'collapse')) return 'visibility: hidden';
      op *= parseFloat(s.opacity);
      if (op < 0.1) return 'near-zero opacity';
      cur = cur.parentElement; first = false;
    }
    var r = el.getBoundingClientRect();
    var docW = Math.max(document.documentElement.scrollWidth, window.innerWidth);
    if (r.right <= 0 || r.left >= docW || r.bottom + window.scrollY <= 0) return 'positioned off-screen';
    if (r.width <= 1 && r.height <= 1) return 'clipped to 1px';
    return null;
  }
  function effectiveBg(el) {
    var layers = [], cur = el;
    while (cur && cur.nodeType === 1) {
      var c = parseColor(cs(cur).backgroundColor);
      if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break; }
      cur = cur.parentElement;
    }
    var base = { r: 255, g: 255, b: 255, a: 1 };
    for (var i = layers.length - 1; i >= 0; i--) base = blend(layers[i], base);
    return base;
  }
  function effectiveOpacity(el) {
    var op = 1, cur = el;
    while (cur && cur.nodeType === 1) { op *= parseFloat(cs(cur).opacity); cur = cur.parentElement; }
    return op;
  }
  function elementContrast(el) {
    var bg = effectiveBg(el), fg = parseColor(cs(el).color) || { r: 0, g: 0, b: 0, a: 1 };
    fg = { r: fg.r, g: fg.g, b: fg.b, a: (fg.a == null ? 1 : fg.a) * effectiveOpacity(el) };
    return contrastRatio(fg, bg);
  }
  function labelText(input) {
    var t = '';
    if (input.labels && input.labels.length) t = textOf(input.labels[0]);
    if (!t) { var l = input.closest('label'); if (l) t = textOf(l); }
    if (!t) t = input.getAttribute('aria-label') || '';
    if (!t && input.getAttribute('aria-labelledby')) {
      var ref = document.getElementById(input.getAttribute('aria-labelledby')); if (ref) t = textOf(ref);
    }
    if (!t && input.parentElement) { var p = textOf(input.parentElement); if (p.length < 240) t = p; }
    return norm(t);
  }
  function nearCheckout(el) {
    try { if (el.closest(CHECKOUT_SEL)) return true; } catch (e) { /* old browsers */ }
    if (/cart|checkout|basket|order|payment|booking/i.test(location.pathname)) return true;
    var p = el.parentElement, i = 0;
    while (p && i < 3) { if (/\btotal\b/i.test((p.textContent || '').slice(0, 600))) return true; p = p.parentElement; i++; }
    return false;
  }

  function mk(el, category, kind, severity, explanation, text, extra) {
    var f = { id: 'dpk-' + (state.nextId++), category: category, label: CATEGORIES[category].label, kind: kind,
      severity: severity, explanation: explanation, text: (text || '').slice(0, 140), element: el, defused: false };
    if (extra) for (var k in extra) f[k] = extra[k];
    return f;
  }
  function seenHas(el, cat) { var s = state.seen.get(el); return !!(s && s[cat]); }
  function seenAdd(el, cat) { var s = state.seen.get(el) || {}; s[cat] = true; state.seen.set(el, s); }

  /** Scan the page. Returns the findings that are new since the last scan. */
  function scan(rootEl) {
    if (!hasDOM) return [];
    rootEl = rootEl || document.body;
    if (!rootEl) return [];
    var els = allElements(rootEl);
    var B = { timer: [], urgency: [], scarcity: [], fee: [], continuity: [] };
    var meta = new Map();

    // Pass A: short text-bearing elements
    for (var i = 0; i < els.length; i++) {
      var el = els[i], raw = el.textContent;
      if (!raw || raw.length > 600) continue;
      var t = textOf(el);
      if (!t || t.length < 3) continue;
      if (t.length <= 80 && hasTimePattern(t)) {
        var prev = state.timerLast.get(el), ticking = prev != null && isCountdownTick(prev, t);
        if (!ticking) state.timerLast.set(el, t);
        var ctx = el.parentElement ? textOf(el.parentElement) : '';
        var idHint = /countdown|timer|clock-down/i.test((el.id || '') + ' ' + (el.className && el.className.baseVal == null ? el.className : ''));
        if (ticking || idHint || isTimerText(t, ctx)) { B.timer.push(el); meta.set(el, { ticking: ticking }); }
      }
      if (t.length <= 240) {
        if (isUrgency(t)) B.urgency.push(el);
        if (isScarcity(t) || isSocialProof(t)) B.scarcity.push(el);
      }
      if (t.length <= 160 && isHiddenFee(t)) B.fee.push(el);
      if (t.length <= 500 && isAutoCharge(t)) B.continuity.push(el);
    }

    var found = [];
    function add(f) { if (!seenHas(f.element, f.category)) { seenAdd(f.element, f.category); found.push(f); } }

    var timers = deepest(B.timer);
    timers.forEach(function (el) {
      add(mk(el, 'fake-urgency', 'timer', 15, EXPLAIN.timer, textOf(el), { badge: 'Fake timer' }));
    });
    var knownTimers = timers.concat(state.findings.filter(function (f) { return f.kind === 'timer'; }).map(function (f) { return f.element; }));
    deepest(B.urgency).forEach(function (el) {
      if (knownTimers.some(function (t) { return el.contains(t); })) return;
      add(mk(el, 'fake-urgency', 'urgency', 10, EXPLAIN.urgency, textOf(el), { badge: 'Fake urgency' }));
    });
    deepest(B.scarcity).forEach(function (el) {
      var t = textOf(el), social = isSocialProof(t) && !isScarcity(t);
      add(mk(el, 'fake-scarcity', social ? 'social' : 'scarcity', social ? 8 : 10, social ? EXPLAIN.social : EXPLAIN.scarcity, t,
        { badge: social ? 'Unverified social proof' : 'Unverified scarcity' }));
    });
    deepest(B.fee).forEach(function (el) {
      if (!nearCheckout(el)) return;
      add(mk(el, 'hidden-costs', 'fee', 15, EXPLAIN.fee, textOf(el), { badge: 'Hidden fee' }));
    });
    deepest(B.continuity).forEach(function (el) {
      var t = textOf(el), small = fontSize(el) < 13;
      var context = t;
      if (!mentionsTrial(t)) {
        var p = el.parentElement, k = 0;
        while (p && k < 3 && !mentionsTrial(context)) { context = textOf(p).slice(0, 1200); p = p.parentElement; k++; }
      }
      if (!mentionsTrial(context)) return;
      if (!small && !isForcedContinuity(t)) return;
      add(mk(el, 'forced-continuity', 'continuity', small ? 16 : 12,
        EXPLAIN.continuity + (small ? ' (Text was ' + Math.round(fontSize(el)) + 'px.)' : ''), t, { badge: 'Auto-renews' }));
    });

    // Pass B: clickables (confirmshaming, visual interference, obstruction)
    var clickables = deepest(qsa(rootEl, CLICKABLE).filter(function (el) { var t = textOf(el); return t && t.length <= 140; }));
    clickables.forEach(function (el) {
      var t = textOf(el);
      if (isCancelText(t)) {
        var why = hiddenReason(el);
        if (why) { add(mk(el, 'obstruction', 'hidden-cancel', 18, EXPLAIN.obstruction + ' (Hidden via ' + why + '.)', t, { badge: 'Hidden cancel link' })); return; }
      }
      var shame = isConfirmshaming(t);
      if (!shame && !isDeclineText(t) && !isCancelText(t)) return;
      if (hiddenReason(el)) return;
      if (shame) add(mk(el, 'confirmshaming', 'confirmshaming', 12, EXPLAIN.confirmshaming, t, { badge: 'Confirmshaming' }));
      var fs = fontSize(el), cr = elementContrast(el), reasons = [];
      if (fs < 11) reasons.push('tiny text (' + Math.round(fs * 10) / 10 + 'px)');
      if (cr < 2.5) reasons.push('low contrast (' + cr.toFixed(2) + ':1)');
      if (reasons.length) add(mk(el, 'visual-interference', 'visual', 10, EXPLAIN.visual + ' Found: ' + reasons.join(', ') + '.', t, { badge: 'Made visible' }));
    });

    // Pass C: checkboxes
    qsa(rootEl, 'input[type="checkbox"]').forEach(function (cb) {
      var label = labelText(cb);
      var cats = classifyCheckbox(label, cb.checked);
      if (cats.indexOf('prechecked') >= 0) add(mk(cb, 'prechecked', 'prechecked', 14, EXPLAIN.prechecked, label, { badge: 'Was pre-checked' }));
      if (cats.indexOf('trick-question') >= 0) add(mk(cb, 'trick-question', 'trick', 14, EXPLAIN.trick, label, { badge: 'Trick question' }));
    });

    // Pass D: sneak into basket
    var sneaks = qsa(rootEl, PREADDED_SEL);
    qsa(rootEl, CART_SEL).forEach(function (cart) {
      qsa(cart, CART_ITEM_SEL).forEach(function (it) {
        var t = textOf(it);
        if (t && t.length <= 200 && isSneakItem(t) && !it.querySelector('input[type="checkbox"]')) sneaks.push(it);
      });
    });
    deepest(Array.from(new Set(sneaks))).forEach(function (el) {
      add(mk(el, 'sneaking', 'sneak', 20, EXPLAIN.sneaking, textOf(el), { badge: "You didn't add this" }));
    });

    // Pass E: nagging overlays
    var vw = window.innerWidth, vh = window.innerHeight, area = Math.max(1, vw * vh);
    var navCands = new Set(qsa(rootEl, NAG_SEL));
    Array.prototype.forEach.call(document.body ? document.body.children : [], function (c) {
      if (c.hasAttribute(UI)) return;
      navCands.add(c);
      Array.prototype.forEach.call(c.children, function (cc) { if (!cc.hasAttribute(UI)) navCands.add(cc); });
    });
    var nags = [];
    navCands.forEach(function (el) {
      if (SKIP_TAGS[el.tagName]) return;
      var s = cs(el);
      if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity) < 0.1) return;
      if (s.position !== 'fixed' && s.position !== 'absolute' && el.tagName !== 'DIALOG') return;
      var r = el.getBoundingClientRect();
      var vis = Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
      var cover = vis / area;
      var dialogish = el.matches('[role="dialog"],[role="alertdialog"],[aria-modal="true"],dialog');
      if (!(cover >= 0.25 || (dialogish && cover >= 0.04))) return;
      if (s.position === 'absolute' && !dialogish && cover < 0.5) return;
      var t = textOf(el).slice(0, 800);
      if (!isNagText(t)) return;
      nags.push(el);
    });
    outermost(nags).forEach(function (el) {
      add(mk(el, 'nagging', 'nag', 9, EXPLAIN.nagging, textOf(el).slice(0, 120), { badge: 'Popup dismissed' }));
    });

    // prune findings whose element left the DOM
    state.findings = state.findings.filter(function (f) {
      if (f.element.isConnected) return true;
      undoDefuse(f); return false;
    });
    state.findings = state.findings.concat(found);
    return found;
  }

  /* ---------- defusing ---------- */
  function setStyle(el, prop, val, undo) {
    var old = el.style.getPropertyValue(prop), pr = el.style.getPropertyPriority(prop);
    el.style.setProperty(prop, val, 'important');
    undo.push(function () { if (old) el.style.setProperty(prop, old, pr); else el.style.removeProperty(prop); });
  }
  function addClass(el, cls, undo) {
    if (el.classList.contains(cls)) return;
    el.classList.add(cls);
    undo.push(function () { el.classList.remove(cls); });
  }
  function makeBadge(f, tone) {
    var b = document.createElement('span');
    b.setAttribute(UI, '');
    b.className = 'dpk-badge dpk-badge--' + tone + ' dpk-badge--enter';
    b.tabIndex = 0;
    b.setAttribute('role', 'note');
    b.setAttribute('aria-label', f.badge + ': ' + f.explanation);
    b.setAttribute('data-dpk-finding', f.id);
    var dot = document.createElement('span'); dot.className = 'dpk-badge__dot';
    var lab = document.createElement('span'); lab.className = 'dpk-badge__label'; lab.textContent = f.badge;
    var tip = document.createElement('span'); tip.className = 'dpk-badge__tip'; tip.setAttribute('role', 'tooltip');
    var tipHead = document.createElement('strong'); tipHead.textContent = f.label;
    var tipBody = document.createElement('span'); tipBody.textContent = f.explanation;
    tip.appendChild(tipHead); tip.appendChild(tipBody);
    b.appendChild(dot); b.appendChild(lab); b.appendChild(tip);
    return b;
  }
  function placeBadge(el, badge) {
    var tag = el.tagName;
    if (tag === 'TR') { var cells = el.cells; (cells && cells.length ? cells[cells.length - 1] : el).appendChild(badge); return; }
    if (tag === 'INPUT') {
      var l = el.closest('label') || (el.labels && el.labels[0]);
      (l || el).insertAdjacentElement('afterend', badge); return;
    }
    if (/^(LI|DIV|P|SECTION|ARTICLE|TD|DD|DT|ASIDE|FOOTER|HEADER)$/.test(tag)) { el.appendChild(badge); return; }
    el.insertAdjacentElement('afterend', badge);
  }
  function chipstack() {
    if (state.chipstack && state.chipstack.isConnected) return state.chipstack;
    var c = document.createElement('div'); c.setAttribute(UI, ''); c.className = 'dpk-chipstack';
    document.body.appendChild(c); state.chipstack = c; return c;
  }
  function findAcceptButton(decline) {
    var p = decline.parentElement, depth = 0;
    while (p && depth < 5) {
      var best = null, bestArea = 0;
      qsa(p, 'button,a,input[type="submit"],input[type="button"],[role="button"]').forEach(function (b) {
        if (b === decline || b.contains(decline) || decline.contains(b)) return;
        if (isDeclineText(textOf(b)) || hiddenReason(b)) return;
        var r = b.getBoundingClientRect(), a = r.width * r.height;
        if (a > bestArea) { bestArea = a; best = b; }
      });
      if (best) return best;
      p = p.parentElement; depth++;
    }
    return null;
  }

  function applyDefuse(f) {
    if (f.defused || !f.element.isConnected) return;
    var el = f.element, undo = [], tone = 'defused', anchor = el;
    switch (f.kind) {
      case 'timer': {
        var clone = el.cloneNode(true);
        clone.setAttribute(UI, '');
        clone.classList.add('dpk-frozen-timer');
        clone.setAttribute('aria-label', 'Frozen fake timer');
        el.insertAdjacentElement('afterend', clone);
        setStyle(el, 'display', 'none', undo);
        undo.push(function () { clone.remove(); });
        anchor = clone;
        break;
      }
      case 'confirmshaming': {
        if (el.tagName === 'INPUT') {
          var oldVal = el.value; el.value = 'No thanks';
          undo.push(function () { el.value = oldVal; });
        } else {
          var kids = Array.prototype.slice.call(el.childNodes);
          var span = document.createElement('span'); span.setAttribute(UI, ''); span.className = 'dpk-neutral-text'; span.textContent = 'No thanks';
          kids.forEach(function (k) { el.removeChild(k); });
          el.appendChild(span);
          undo.push(function () { span.remove(); kids.forEach(function (k) { el.appendChild(k); }); });
        }
        break;
      }
      case 'prechecked': {
        if (el.checked) {
          el.checked = false;
          el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
          undo.push(function () { el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); });
        }
        break;
      }
      case 'hidden-cancel': {
        var wrap = document.createElement('span'); wrap.setAttribute(UI, ''); wrap.className = 'dpk-revealed';
        var link = document.createElement('a');
        link.className = 'dpk-revealed-link'; link.textContent = textOf(el) || 'Cancel';
        var href = el.getAttribute && el.getAttribute('href');
        link.href = href || '#';
        link.addEventListener('click', function (e) { if (!href || href === '#') { e.preventDefault(); el.click(); } });
        wrap.appendChild(link);
        var host = el.parentElement;
        while (host && host !== document.body && hiddenReason(host)) host = host.parentElement;
        if (host === el.parentElement) el.insertAdjacentElement('afterend', wrap); else (host || document.body).appendChild(wrap);
        undo.push(function () { wrap.remove(); });
        anchor = null;
        wrap.appendChild(makeBadgeFor(f, tone, undo, true));
        break;
      }
      case 'visual': {
        var acc = findAcceptButton(el), s = acc ? cs(acc) : null;
        var fsz = s ? Math.max(parseFloat(s.fontSize), 14) + 'px' : '15px';
        setStyle(el, 'font-size', fsz, undo);
        setStyle(el, 'opacity', '1', undo);
        setStyle(el, 'line-height', '1.3', undo);
        setStyle(el, 'display', 'inline-block', undo);
        setStyle(el, 'padding', s && s.paddingTop !== '0px' ? s.paddingTop + ' ' + s.paddingRight : '10px 18px', undo);
        setStyle(el, 'font-weight', s ? s.fontWeight : '600', undo);
        setStyle(el, 'border-radius', s ? s.borderRadius : '8px', undo);
        setStyle(el, 'color', '#14161c', undo);
        setStyle(el, 'background', '#ffffff', undo);
        setStyle(el, 'border', '2px solid #14161c', undo);
        setStyle(el, 'text-decoration', 'none', undo);
        addClass(el, 'dpk-restyled', undo);
        break;
      }
      case 'nag': {
        setStyle(el, 'display', 'none', undo);
        [document.documentElement, document.body].forEach(function (n) {
          if (cs(n).overflow === 'hidden' || cs(n).overflowY === 'hidden') { setStyle(n, 'overflow', 'auto', undo); }
        });
        var chip = makeBadgeFor(f, tone, undo, true);
        chip.classList.add('dpk-chip');
        chipstack().appendChild(chip);
        anchor = null;
        break;
      }
      case 'fee': tone = 'flag'; addClass(el, 'dpk-flag-fee', undo); break;
      case 'sneak': tone = 'flag'; addClass(el, 'dpk-flag-sneak', undo); break;
      case 'continuity': tone = 'flag'; addClass(el, 'dpk-enlarge', undo); break;
      case 'trick': tone = 'flag'; break;
      default: tone = 'flag'; addClass(el, 'dpk-flag', undo);
    }
    if (anchor) {
      var b = makeBadge(f, tone);
      placeBadge(anchor, b);
      undo.push(function () { b.remove(); });
    }
    if (el.classList) {
      el.classList.add('dpk-pulse');
      setTimeout(function () { el.classList.remove('dpk-pulse'); }, 1400);
    }
    f.defused = true; f._undo = undo;
  }
  function makeBadgeFor(f, tone, undo) {
    var b = makeBadge(f, tone);
    undo.push(function () { b.remove(); });
    return b;
  }
  function undoDefuse(f) {
    if (!f.defused) return;
    var u = f._undo || [];
    for (var i = u.length - 1; i >= 0; i--) { try { u[i](); } catch (e) { /* element gone */ } }
    f._undo = []; f.defused = false;
    if (f.element && f.element.classList) f.element.classList.remove('dpk-pulse');
  }
  function quiet(fn) {
    try { fn(); } finally { if (state.observer) state.observer.takeRecords(); }
  }
  /** Defuse a list of findings (default: all). `stagger` ms between each for a reveal animation. */
  function defuse(list, stagger) {
    list = list || state.findings;
    stagger = stagger == null ? state.stagger : stagger;
    list.forEach(function (f, i) {
      if (!stagger) { quiet(function () { applyDefuse(f); }); return; }
      var h = setTimeout(function () { quiet(function () { applyDefuse(f); }); emit(true); }, i * stagger);
      state.pending.push(h);
    });
  }
  function restore() {
    state.pending.forEach(clearTimeout); state.pending = [];
    quiet(function () { state.findings.slice().reverse().forEach(undoDefuse); });
    if (state.chipstack) { state.chipstack.remove(); state.chipstack = null; }
  }

  /* ---------- live mode ---------- */
  function serialize(f) {
    return { id: f.id, category: f.category, label: f.label, kind: f.kind, badge: f.badge, severity: f.severity,
      explanation: f.explanation, text: f.text, defused: f.defused };
  }
  function getReport() {
    var s = computeScore(state.findings), by = {};
    state.findings.forEach(function (f) {
      (by[f.category] = by[f.category] || { label: f.label, count: 0, findings: [] });
      by[f.category].count++; by[f.category].findings.push(serialize(f));
    });
    return { score: s.score, grade: s.grade, total: state.findings.length, defuse: state.defuse,
      byCategory: by, findings: state.findings.map(serialize), url: hasDOM ? location.href : '' };
  }
  function emit(force) {
    if (!state.onUpdate) return;
    var r = getReport(), sig = r.score + '|' + r.total + '|' + r.findings.filter(function (f) { return f.defused; }).length;
    if (!force && sig === state.lastSig) return;
    state.lastSig = sig;
    try { state.onUpdate(r); } catch (e) { /* listener error */ }
  }
  function rescan() {
    if (!hasDOM) return getReport();
    state.lastRun = Date.now();
    var fresh;
    quiet(function () { fresh = scan(); });
    if (state.defuse && fresh.length) defuse(fresh);
    emit();
    return getReport();
  }
  function relevant(records) {
    var timers = state.findings.filter(function (f) { return f.kind === 'timer'; }).map(function (f) { return f.element; });
    return records.some(function (r) {
      var t = r.target;
      if (isOurs(t)) return false;
      if (r.type === 'childList') {
        var addedOurs = Array.prototype.every.call(r.addedNodes, isOurs) && Array.prototype.every.call(r.removedNodes, function (n) { return n.nodeType === 1 && n.hasAttribute && n.hasAttribute(UI); });
        if ((r.addedNodes.length || r.removedNodes.length) && addedOurs) return false;
      }
      for (var i = 0; i < timers.length; i++) if (timers[i].contains(t)) return false;
      return true;
    });
  }
  function schedule() {
    if (state.timer) return;
    var wait = Math.max(0, THROTTLE_MS - (Date.now() - state.lastRun));
    state.timer = setTimeout(function () { state.timer = null; if (state.running) rescan(); }, wait);
  }
  /** Start live detection. opts: { defuse: bool, stagger: ms, onUpdate: fn(report) } */
  function start(opts) {
    if (!hasDOM) return getReport();
    opts = opts || {};
    state.onUpdate = opts.onUpdate || state.onUpdate;
    state.defuse = !!opts.defuse;
    state.stagger = opts.stagger || 0;
    state.lastSig = '';
    if (!state.running) {
      state.running = true;
      state.observer = new MutationObserver(function (recs) { if (relevant(recs)) schedule(); });
      state.observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true,
        attributeFilter: ['style', 'class', 'hidden', 'open', 'aria-hidden', 'aria-modal'] });
    }
    rescan();
    // a second look catches timers that only reveal themselves by ticking
    setTimeout(function () { if (state.running) rescan(); }, THROTTLE_MS + 200);
    emit(true);
    return getReport();
  }
  function stop() {
    if (state.observer) state.observer.disconnect();
    state.observer = null; state.running = false;
    clearTimeout(state.timer); state.timer = null;
    restore();
    state.findings = []; state.seen = new WeakMap(); state.timerLast = new WeakMap(); state.lastSig = '';
  }
  function setDefuse(on) {
    state.defuse = !!on;
    if (on) defuse(state.findings.filter(function (f) { return !f.defused; }), 0); else restore();
    emit(true);
    return getReport();
  }
  function getFinding(id) {
    for (var i = 0; i < state.findings.length; i++) if (state.findings[i].id === id) return state.findings[i];
    return null;
  }

  return {
    version: '0.1.0',
    CATEGORIES: CATEGORIES,
    GRADES: GRADES,
    // pure
    normalize: norm,
    isUrgency: isUrgency, hasTimePattern: hasTimePattern, parseDuration: parseDuration,
    isCountdownTick: isCountdownTick, isTimerText: isTimerText,
    isScarcity: isScarcity, isSocialProof: isSocialProof,
    isConfirmshaming: isConfirmshaming, isDeclineText: isDeclineText, isCancelText: isCancelText,
    isOptInLabel: isOptInLabel, countNegations: countNegations, isDoubleNegative: isDoubleNegative, classifyCheckbox: classifyCheckbox,
    isHiddenFee: isHiddenFee, isForcedContinuity: isForcedContinuity, isAutoCharge: isAutoCharge, mentionsTrial: mentionsTrial,
    isSneakItem: isSneakItem, isNagText: isNagText,
    parseColor: parseColor, luminance: luminance, contrastRatio: contrastRatio, blend: blend,
    computeScore: computeScore, gradeFor: gradeFor,
    // DOM
    scan: scan, rescan: rescan, defuse: defuse, restore: restore,
    start: start, stop: stop, setDefuse: setDefuse, getReport: getReport, getFinding: getFinding
  };
});
