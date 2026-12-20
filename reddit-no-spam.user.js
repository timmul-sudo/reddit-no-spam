// ==UserScript==
// @name         Reddit No Spam
// @namespace    https://github.com/timmul-sudo/reddit-no-spam
// @version      2.0.0
// @description  Cleans up Reddit in a phone browser: removes "open in app" pop-ups (and unlocks scrolling they froze), hides promoted posts and ads, and can hide "suggested for you" posts and recommendation boxes. Each part can be switched on or off in Tampermonkey's menu.
// @match        *://*.reddit.com/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @run-at       document-start
// @updateURL    https://timmul-sudo.github.io/reddit-no-spam/reddit-no-spam.user.js
// @downloadURL  https://timmul-sudo.github.io/reddit-no-spam/reddit-no-spam.user.js
// ==/UserScript==

(function () {
  'use strict';

  /* ---------------- settings ---------------- */
  const FEATURES = {
    nags:      { label: 'App pop-ups',            def: true },
    ads:       { label: 'Promoted posts & ads',   def: true },
    suggested: { label: 'Suggested posts & boxes', def: false },
  };
  const S = {};
  try { Object.assign(S, JSON.parse(GM_getValue('rns_settings', '{}'))); } catch (e) { /* ignore */ }
  for (const k in FEATURES) if (typeof S[k] !== 'boolean') S[k] = FEATURES[k].def;
  const save = () => { try { GM_setValue('rns_settings', JSON.stringify(S)); } catch (e) { /* ignore */ } };

  const count = { nags: 0, ads: 0, suggested: 0 };
  let menuIds = [];
  function buildMenu() {
    try {
      for (const id of menuIds) GM_unregisterMenuCommand(id);
      menuIds = [];
      for (const k in FEATURES) {
        menuIds.push(GM_registerMenuCommand(`Hide ${FEATURES[k].label}: ${S[k] ? 'ON' : 'OFF'} (tap to switch)`, () => {
          S[k] = !S[k]; save(); buildMenu();
          if (S[k]) sweep(); else if (confirm('Reload the page to bring those back?')) location.reload();
        }));
      }
      menuIds.push(GM_registerMenuCommand('What was hidden on this page?', () => alert(
        `App pop-ups removed: ${count.nags}\nPromoted posts & ads hidden: ${count.ads}\nSuggested posts & boxes hidden: ${count.suggested}`)));
    } catch (e) { /* ignore */ }
  }
  buildMenu();

  /* ---------------- helpers ---------------- */
  // hide rather than delete posts, so Reddit's own feed code doesn't trip over missing elements
  const hide = (el, kind) => {
    if (!el || el.__rnsDone) return;
    el.__rnsDone = true;
    el.style.setProperty('display', 'none', 'important');
    count[kind]++;
  };
  // the whole feed entry around something (Reddit wraps each post in an <article>)
  // (comments only when asked: a comment that just says "Promoted" isn't an ad)
  const postOf = (el, comments) => {
    const sel = 'article, shreddit-post, .thing, [data-testid="post-container"]' + (comments ? ', shreddit-comment' : '');
    for (let n = el; n; n = n.parentElement || (n.getRootNode && n.getRootNode().host)) {
      if (!n.tagName) continue;
      if (n.matches(sel)) {
        const art = n.tagName !== 'ARTICLE' && n.parentElement && n.parentElement.closest('article');
        return art || n;
      }
    }
    return null;
  };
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
  const textNodes = (root, re, max = 200) => {
    const out = [];
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) if (n.data.length < max && re.test(n.data)) out.push(n);
    return out;
  };
  // the post a label belongs to (none if it's inside a comment), plus its <article> wrapper if that's just around it
  function labelPost(node) {
    for (let n = node.parentElement || (node.parentNode && node.parentNode.host); n; n = n.parentElement || (n.getRootNode && n.getRootNode().host)) {
      if (!n.tagName) continue;
      if (n.matches('shreddit-comment, shreddit-comment-tree, .comment, [data-testid="comment"]')) return null;
      if (n.matches('shreddit-post, .thing, [data-testid="post-container"], shreddit-ad-post')) {
        const art = n.parentElement && n.parentElement.closest('article');
        return art && art.getBoundingClientRect().height <= n.getBoundingClientRect().height + 250 ? art : n;
      }
    }
    return null;
  }
  const up = n => n.parentElement || (n.getRootNode && n.getRootNode().host) || null;

  /* ---------------- 1. app pop-ups ---------------- */
  const NAG_SELECTORS = [
    '#app-upsell-blocking-bottom-sheet-direct', '#xpromo-bottom-sheet', 'shreddit-experience-tree',
    'xpromo-new-app-selector', 'xpromo-app-selector', 'xpromo-nsfw-blocking-container',
    '.XPromoPopup', '.XPromoPopupRpl', '.XPromoBottomBar', '.XPromoInFeed', '.AppSelectorModal__body',
    '.useApp', '.TopNav__promoButton',
    'a[href*="reddit.app.link"]', 'a[href^="intent:"]', 'a[href^="reddit://"]',
    'faceplate-tracker[noun*="xpromo" i]', '[data-testid*="xpromo" i]', '[id^="xpromo" i]',
  ].join(',');
  // no closing \b: buttons often run together in the text ("Open in appContinue")
  const NAG_TEXT = /\b(open in (the )?app|open app|get the (reddit )?app|use the app|view in (the )?app|continue in (the )?app|reddit app|download the app|app to keep using)/i;
  const LOCK_CLASSES = ['rpl-scroll-lock', 'scroll-is-blocked', 'scroll-disabled', 'overflow-hidden', 'no-scroll'];

  const removeNag = el => {
    if (!el || !el.isConnected || el.__rnsDone) return;
    el.__rnsDone = true;
    // a bottom sheet often sits inside a full-screen wrapper with a dark backdrop: remove that too
    let top = el;
    for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      if (isFixedCover(p) && (p.textContent || '').trim().length < 600) top = p; else break;
    }
    top.remove();
    count.nags++;
  };
  const isFixedCover = el => {
    const cs = getComputedStyle(el);
    if (cs.position !== 'fixed' && el.tagName !== 'DIALOG') return false;
    const r = el.getBoundingClientRect();
    return r.width >= innerWidth * 0.9 && r.height >= innerHeight * 0.5;
  };
  function looksLikeNag(el) {
    if (!(el instanceof Element) || !el.isConnected) return false;
    const tag = el.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'HTML' || tag === 'BODY') return false;
    const cs = getComputedStyle(el);
    if (cs.position !== 'fixed' && cs.position !== 'sticky' && tag !== 'DIALOG') return false;
    const r = el.getBoundingClientRect();
    if (r.width < innerWidth * 0.6 || r.height < 40) return false;
    if (cs.position === 'sticky' && r.top < innerHeight * 0.5) return false;  // a sticky header is not a nag
    const text = (el.innerText || el.textContent || '').trim();             // innerText keeps the gaps between buttons
    return text.length < 600 && NAG_TEXT.test(text);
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
  function sweepNags(root) {
    for (const el of root.querySelectorAll(NAG_SELECTORS)) removeNag(el);
    for (const n of textNodes(root, NAG_TEXT)) {
      let el = n.parentElement || (n.parentNode && n.parentNode.host);
      for (let i = 0; el && i < 12; i++, el = up(el)) if (looksLikeNag(el)) { removeNag(el); break; }
    }
    for (const el of root.querySelectorAll('a, button')) {   // small "Open app" buttons in the header
      const t = (el.textContent || '').trim();
      if (t.length < 30 && /^(open( in)? app|get( the)? app|use app)$/i.test(t)) removeNag(el);
    }
  }

  /* ---------------- 2. promoted posts & ads ---------------- */
  const AD_SELECTORS = [
    // current Reddit
    'shreddit-ad-post', 'shreddit-comments-page-ad', 'shreddit-sidebar-ad', 'shreddit-dynamic-ad-link',
    'shreddit-comment-tree-ad', 'shreddit-feed-ad', 'ad-slot', '[slot^="ad-" i]',
    'shreddit-post[promoted]', 'shreddit-post[is-promoted]', 'shreddit-post[ad]', '[data-promoted="true"]',
    // older layouts
    '.promotedlink', '.promoted', '#ad_main', '.ad-container', '.sidebar-ad', '[data-before-content="advertisement"]',
    '[data-testid="ad-post"]', '[data-adclicklocation]',
  ].join(',');
  // the little "Promoted" / "Sponsored" tag on an ad that looks like a normal post
  const AD_LABEL = /^\s*(promoted|sponsored|ad|advertisement)\s*[·•]?\s*$/i;
  // the ad plus its feed wrapper, but only if the wrapper is just around the ad (never a whole page)
  function adBox(el) {
    const p = postOf(el, true);
    if (!p || p === el || !p.contains(el) && !(p.shadowRoot && p.shadowRoot.contains(el))) return el;
    return p.getBoundingClientRect().height <= el.getBoundingClientRect().height + 250 ? p : el;
  }
  function sweepAds(root) {
    for (const el of root.querySelectorAll(AD_SELECTORS)) hide(adBox(el), 'ads');
    for (const n of textNodes(root, AD_LABEL, 30)) {
      const p = labelPost(n);
      if (p && !p.__rnsDone) hide(p, 'ads');
    }
  }

  /* ---------------- 3. suggested posts & recommendation boxes ---------------- */
  // labels Reddit puts on posts from communities you don't follow, and headings of recommendation boxes
  const SUGGESTED_LABEL = /^\s*(suggested for you|suggested|recommended( for you)?|because you (visited|viewed|joined|follow|showed interest|'ve shown interest)[^]*|popular (on reddit|near you|right now)|similar to [^]*|more posts you may like|you might like|people also (search|visited)[^]*)\s*$/i;
  const BOX_HEADING = /^\s*(popular communities|recommended communities|suggested communities|communities you might like|trending today|trending (on reddit|searches)|today's top (content|growing communities)|related communities|similar communities|more posts you may like|explore( more)? communities)\s*$/i;
  const BOX_SELECTORS = [
    'community-recommendation', 'shreddit-recommendations', 'recommended-communities', 'pdp-recommendations',
    'shreddit-gallery-recommendation', 'trending-searches', 'search-dynamic-id-cache-controller[trending]',
    '[data-testid="trending-carousel"]', '[data-testid*="recommend" i]', '[bundlename*="recommend" i]',
  ].join(',');
  function sweepSuggested(root) {
    for (const el of root.querySelectorAll(BOX_SELECTORS)) hide(el, 'suggested');
    for (const n of textNodes(root, SUGGESTED_LABEL, 80)) {
      const p = labelPost(n);
      if (p && !p.__rnsDone) hide(p, 'suggested');
    }
    for (const n of textNodes(root, BOX_HEADING, 60)) {
      // the box: the nearest container around the heading that isn't the whole page
      let box = n.parentElement || n.parentNode.host;
      for (let i = 0; box && i < 6; i++) {
        const nx = up(box);
        if (!nx || nx === document.body || nx === document.documentElement) break;
        const r = nx.getBoundingClientRect();
        if (r.height > innerHeight * 1.5) break;   // gone past the box into the page
        box = nx;
        if (/^(ASIDE|SECTION|FACEPLATE-TRACKER|DIV)$/.test(box.tagName) && box.querySelectorAll('a').length >= 2) break;
      }
      if (box && !box.__rnsDone) hide(box, 'suggested');
    }
  }

  /* ---------------- running it ---------------- */
  let pending = false;
  function sweep() {
    pending = false;
    const before = count.nags;
    for (const root of roots()) {
      try {
        if (S.nags) sweepNags(root);
        if (S.ads) sweepAds(root);
        if (S.suggested) sweepSuggested(root);
      } catch (e) { /* keep going with the other parts */ }
    }
    if (S.nags && (count.nags !== before || (document.documentElement && document.documentElement.classList.contains('rpl-scroll-lock')))) unlock();
  }
  const schedule = () => { if (!pending) { pending = true; setTimeout(sweep, 200); } };

  // ads that arrive with new posts are hidden at once, before they're drawn
  function quick(muts) {
    if (S.ads) {
      for (const m of muts) for (const n of m.addedNodes) {
        if (n.nodeType !== 1) continue;
        if (n.matches(AD_SELECTORS)) hide(adBox(n), 'ads');
        else for (const el of n.querySelectorAll(AD_SELECTORS)) hide(adBox(el), 'ads');
      }
    }
    schedule();
  }
  const watch = () => new MutationObserver(quick).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
  if (document.documentElement) watch();
  else new MutationObserver((m, o) => { if (document.documentElement) { o.disconnect(); watch(); schedule(); } }).observe(document, { childList: true });
  document.addEventListener('DOMContentLoaded', sweep);
  window.addEventListener('load', sweep);
  // Reddit adds parts of its UI inside shadow roots, which the observer above can't see into
  setInterval(sweep, 2000);
})();
