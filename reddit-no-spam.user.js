// ==UserScript==
// @name         Reddit No App Nag
// @namespace    https://github.com/timmul-sudo/reddit-media-grid
// @version      1.0.0
// @description  Removes Reddit's "open in app" / "get the app" pop-ups, bottom sheets and buttons in a phone browser, and unlocks scrolling if the pop-up froze the page.
// @match        *://*.reddit.com/*
// @grant        GM_registerMenuCommand
// @run-at       document-start
// @updateURL    https://timmul-sudo.github.io/reddit-no-spam/reddit-no-spam.user.js
// @downloadURL  https://timmul-sudo.github.io/reddit-no-spam/reddit-no-spam.user.js
// ==/UserScript==

(function () {
  'use strict';

  // Reddit's known app-nag elements (several generations of the site)
  const NAG_SELECTORS = [
    '#app-upsell-blocking-bottom-sheet-direct',
    '#xpromo-bottom-sheet',
    'shreddit-experience-tree',
    'xpromo-new-app-selector', 'xpromo-app-selector', 'xpromo-nsfw-blocking-container',
    '.XPromoPopup', '.XPromoPopupRpl', '.XPromoBottomBar', '.XPromoInFeed', '.AppSelectorModal__body',
    '.useApp', '.TopNav__promoButton',
    // "open in app" links and buttons
    'a[href*="reddit.app.link"]', 'a[href^="intent:"]', 'a[href^="reddit://"]',
    'faceplate-tracker[noun*="xpromo" i]', '[data-testid*="xpromo" i]', '[id^="xpromo" i]',
  ].join(',');
  // wording used on the pop-ups and buttons
  const NAG_TEXT = /\b(open in (the )?app|open app|get the (reddit )?app|use the app|view in (the )?app|continue in (the )?app|reddit app|download the app|app to keep using)/i;  // no closing \b: buttons often run together ("Open in appContinue")
  const LOCK_CLASSES = ['rpl-scroll-lock', 'scroll-is-blocked', 'scroll-disabled', 'overflow-hidden', 'no-scroll'];

  let hidden = 0;
  try {
    GM_registerMenuCommand('How many app pop-ups were removed here?', () => alert(`Reddit No App Nag removed ${hidden} app pop-up(s) or button(s) on this page.`));
  } catch (e) { /* ignore */ }

  const remove = el => {
    if (!el || !el.isConnected || el.__rnanDone) return;
    el.__rnanDone = true;
    // a bottom sheet / dialog often sits inside a full-screen wrapper with a dark backdrop: remove that too
    let top = el;
    for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      if (isFixedCover(p) && shortText(p)) top = p; else break;
    }
    top.remove();
    hidden++;
  };
  const shortText = el => (el.textContent || '').trim().length < 600;
  const isFixedCover = el => {
    const cs = getComputedStyle(el);
    if (cs.position !== 'fixed' && el.tagName !== 'DIALOG') return false;
    const r = el.getBoundingClientRect();
    return r.width >= innerWidth * 0.9 && r.height >= innerHeight * 0.5;
  };

  // a fixed pop-up near the bottom (or covering the screen) that talks about the app
  function looksLikeNag(el) {
    if (!(el instanceof Element) || !el.isConnected) return false;
    const tag = el.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'HTML' || tag === 'BODY') return false;
    const cs = getComputedStyle(el);
    if (cs.position !== 'fixed' && cs.position !== 'sticky' && tag !== 'DIALOG') return false;
    const r = el.getBoundingClientRect();
    if (r.width < innerWidth * 0.6 || r.height < 40) return false;
    if (cs.position === 'sticky' && r.top < innerHeight * 0.5) return false;  // a sticky header is not a nag
    const text = (el.innerText || el.textContent || '').trim();   // innerText keeps the gaps between buttons
    return text.length < 600 && NAG_TEXT.test(text);
  }

  // every open shadow root on the page (Reddit builds much of its UI inside them)
  function roots() {
    const out = [document];
    const walk = root => {
      for (const el of root.querySelectorAll('*')) {
        if (el.shadowRoot) { out.push(el.shadowRoot); walk(el.shadowRoot); }
      }
    };
    try { walk(document); } catch (e) { /* ignore */ }
    return out;
  }

  function unlock() {
    for (const el of [document.documentElement, document.body]) {
      if (!el) continue;
      for (const c of LOCK_CLASSES) el.classList.remove(c);
      const st = el.style;
      if (st.overflow === 'hidden' || st.overflowY === 'hidden') { st.removeProperty('overflow'); st.removeProperty('overflow-y'); }
      if (st.position === 'fixed') { const y = -parseInt(st.top || '0', 10) || 0; st.removeProperty('position'); st.removeProperty('top'); if (y) window.scrollTo(0, y); }
      if (st.pointerEvents === 'none') st.removeProperty('pointer-events');
      if (getComputedStyle(el).overflowY === 'hidden') st.setProperty('overflow-y', 'auto', 'important');
    }
  }

  let pending = false;
  function sweep() {
    pending = false;
    const before = hidden;
    for (const root of roots()) {
      for (const el of root.querySelectorAll(NAG_SELECTORS)) remove(el);
      // pop-ups without a known name: find text about the app, then a fixed panel around it
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const found = [];
      for (let n = w.nextNode(); n; n = w.nextNode()) if (n.data.length < 200 && NAG_TEXT.test(n.data)) found.push(n);
      for (const n of found) {
        let el = n.parentElement || (n.parentNode && n.parentNode.host);
        for (let i = 0; el && i < 12; i++, el = el.parentElement || (el.getRootNode && el.getRootNode().host)) {
          if (looksLikeNag(el)) { remove(el); break; }
        }
      }
      // small "Open app" buttons in the header
      for (const el of root.querySelectorAll('a, button')) {
        const t = (el.textContent || '').trim();
        if (t.length < 30 && /^(open( in)? app|get( the)? app|use app|open)$/i.test(t) && (t.toLowerCase() !== 'open' || /app/i.test(el.getAttribute('aria-label') || '') )) remove(el);
      }
    }
    if (hidden !== before || document.documentElement.classList.contains('rpl-scroll-lock')) unlock();
  }
  const schedule = () => { if (!pending) { pending = true; setTimeout(sweep, 300); } };

  const watch = () => new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
  if (document.documentElement) watch();
  else new MutationObserver((m, o) => { if (document.documentElement) { o.disconnect(); watch(); schedule(); } }).observe(document, { childList: true });
  document.addEventListener('DOMContentLoaded', sweep);
  window.addEventListener('load', sweep);
  // Reddit adds parts of its UI inside shadow roots, which the observer above can't see into
  setInterval(sweep, 2000);
})();
