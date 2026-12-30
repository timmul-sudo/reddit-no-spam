// ==UserScript==
// @name         Reddit No Trump
// @namespace    https://github.com/timmul-sudo/reddit-no-spam
// @version      1.0.0
// @description  Hides Reddit posts about Donald Trump from feeds, subreddits and search. Leaves trumpets, trump cards and Judd Trump alone.
// @match        *://*.reddit.com/*
// @noframes
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @run-at       document-start
// @updateURL    https://timmul-sudo.github.io/reddit-no-spam/reddit-no-trump.user.js
// @downloadURL  https://timmul-sudo.github.io/reddit-no-spam/reddit-no-trump.user.js
// ==/UserScript==

(function () {
  'use strict';

  /* ---------------- settings ---------------- */
  const S = {
    on: GM_getValue('rnt_on', true),
    related: GM_getValue('rnt_related', false),   // also hide MAGA, Mar-a-Lago, Truth Social...
  };
  const hiddenIds = new Set();
  let menuIds = [];
  function buildMenu() {
    menuIds.forEach(id => GM_unregisterMenuCommand(id));
    const toggle = (key, label) => GM_registerMenuCommand(`${label}: ${S[key] ? 'ON' : 'OFF'} (tap to switch)`, () => {
      S[key] = !S[key];
      GM_setValue('rnt_' + key, S[key]);
      buildMenu();
      sweep();
    });
    menuIds = [
      toggle('on', 'Hide Trump posts'),
      toggle('related', 'Also hide MAGA, Mar-a-Lago, Truth Social'),
      GM_registerMenuCommand('How many were hidden?', () => alert(`Trump posts hidden since this page loaded: ${hiddenIds.size}`)),
    ];
  }

  /* ---------------- is it about him? ---------------- */
  const NOT_HIM = /\b(judd[\s_-]+trump|trump[\s_-]+(cards?|suits?)|no[\s_-]?trumps?(?=\s+(bid|contract|hand|opening)))\b/gi;
  // "trump" but not trumpet, trumped, trumping or the verb "trumps"
  const TRUMP = /(?<![a-z])(?:real)?(?:donald[\s_.-]*(?:j[\s_.-]*)?)?trump(?!et|ed(?![a-z])|ing(?![a-z])|s(?![a-z]))/gi;
  const OTHER_NAMES = /(?:^|\b(?:the|donald|president)\s+)trumps\b|\b(?:drumpf|djt|potus\s*4[57])\b/gi;
  const RELATED = /\bmaga\b|\bmar[\s-]?a[\s-]?lago\b|\btruth[\s-]?social\b/gi;
  const SNOOKER = /\bsnooker\b/i;

  function mentions(text) {
    const t = (text || '').replace(NOT_HIM, ' ');
    if (SNOOKER.test(t) && !/donald/i.test(t)) return 0;   // the other famous Trump
    const n = re => (t.match(re) || []).length;
    return n(TRUMP) + n(OTHER_NAMES) + (S.related ? n(RELATED) : 0);
  }
  const subIsTrump = s => /trump(?!et)|the_?donald/i.test(s) || (S.related && /maga(?![a-z])/i.test(s));

  function isAbout({ sub = '', title = '', flair = '', url = '', text = '' }) {
    if (subIsTrump(sub)) return true;
    if (/snooker/i.test(sub) && !/donald/i.test(title)) return false;
    if (mentions(title) || mentions(flair) || mentions(url.replace(/[-_/+]|%20/g, ' '))) return true;
    return mentions(text) >= 2;   // one passing mention in the body doesn't make a post about him
  }

  /* ---------------- reading posts ---------------- */
  const POSTS = 'shreddit-post, .thing.link, [data-testid="post-container"]';
  const attr = (el, ...names) => { for (const n of names) if (el.getAttribute(n)) return el.getAttribute(n); return ''; };
  const textOf = (el, sel) => [...el.querySelectorAll(sel)].map(e => e.textContent).join(' ');
  const idIn = s => ((s || '').match(/\/comments\/([a-z0-9]+)/i) || [])[1] || '';

  // all the text in a post, with a gap between elements so words don't run together
  function spaced(el) {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let out = '';
    while (w.nextNode()) out += w.currentNode.data + ' ';
    return out;
  }

  const read = p => ({
    id: attr(p, 'id', 'data-fullname').replace(/^(thing_)?t3_/, '') || idIn(attr(p, 'permalink', 'data-permalink')),
    sub: attr(p, 'subreddit-prefixed-name', 'subreddit-name', 'data-subreddit'),
    title: attr(p, 'post-title') || textOf(p, '[slot="title"], a.title, h1, h3'),
    flair: textOf(p, 'shreddit-post-flair, .linkflairlabel'),
    url: attr(p, 'content-href', 'data-url'),
    text: spaced(p),
  });

  // the feed entry around a post, if it holds just that post
  function boxOf(p) {
    const a = p.closest('article');
    return a && a.querySelectorAll(POSTS).length === 1 ? a : p;
  }

  /* ---------------- hiding ---------------- */
  // hidden with an attribute, not deleted, so Reddit's feed keeps working and posts can come back
  const MARK = 'data-no-trump';
  function setHidden(el, hide, id) {
    if (hide) { hiddenIds.add(id); if (!el.hasAttribute(MARK)) el.setAttribute(MARK, ''); }
    else if (el.hasAttribute(MARK)) el.removeAttribute(MARK);
  }
  function addStyle() {
    if (document.getElementById('rnt-style')) return;
    const st = document.createElement('style');
    st.id = 'rnt-style';
    st.textContent = `[${MARK}], [${MARK}] + hr { display: none !important; }`;
    (document.head || document.documentElement).appendChild(st);
  }

  function sweep() {
    if (!document.documentElement) return;
    addStyle();
    const open = idIn(location.pathname);   // a post you opened yourself stays visible
    for (const p of document.querySelectorAll(POSTS)) {
      const d = read(p);
      setHidden(boxOf(p), S.on && !(open && d.id === open) && isAbout(d), d.id || d.title);
    }
    // search results, carousels and "related posts" lists, which are plain links to posts
    const cards = new Map();
    for (const a of document.querySelectorAll('a[href*="/comments/"]')) {
      if (a.closest(POSTS + ', shreddit-comment, .comment, .md, .usertext')) continue;
      const box = a.closest('[data-testid="search-post-unit"], [data-testid="search-sdui-post"], .search-result-link, li');
      if (!box || box.querySelector(POSTS)) continue;
      const href = a.getAttribute('href');
      const id = idIn(href);
      const sub = (href.match(/\/r\/([^/]+)/) || [])[1];
      const label = a.getAttribute('aria-label') || a.textContent;
      const c = cards.get(box) || { ids: new Set(), hit: false };
      c.ids.add(id);
      c.hit = c.hit || (id !== open && isAbout({ sub, title: label }));
      cards.set(box, c);
    }
    for (const [box, c] of cards) setHidden(box, S.on && c.hit && c.ids.size === 1, [...c.ids][0]);
  }

  /* ---------------- running it ---------------- */
  buildMenu();
  let timer = 0;
  const later = () => { if (!timer) timer = setTimeout(() => { timer = 0; sweep(); }, 250); };
  new MutationObserver(muts => {
    // new posts are checked straight away, before they are drawn; everything else shortly after
    const fresh = muts.some(m => [...m.addedNodes].some(n => n.nodeType === 1 && (n.matches(POSTS) || n.querySelector(POSTS))));
    if (fresh) sweep(); else later();
  }).observe(document, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', sweep);
  sweep();
})();
