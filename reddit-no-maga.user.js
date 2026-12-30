// ==UserScript==
// @name         Reddit No MAGA
// @namespace    https://github.com/timmul-sudo/reddit-no-spam
// @version      1.0.0
// @description  Hides Reddit posts about MAGA: Trump, his cabinet, allied politicians, media figures and signature policies. You can add your own words from the Tampermonkey menu.
// @match        *://*.reddit.com/*
// @noframes
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @run-at       document-start
// @updateURL    https://timmul-sudo.github.io/reddit-no-spam/reddit-no-maga.user.js
// @downloadURL  https://timmul-sudo.github.io/reddit-no-spam/reddit-no-maga.user.js
// ==/UserScript==

(function () {
  'use strict';

  /* ---------------- settings ---------------- */
  const S = {
    on: GM_getValue('rnm_on', true),
    policies: GM_getValue('rnm_policies', true),
    linked: GM_getValue('rnm_linked', true),
    words: GM_getValue('rnm_words', ''),        // your own extra words, separated by commas
  };
  const hiddenIds = new Set();
  let menuIds = [];
  function buildMenu() {
    menuIds.forEach(id => GM_unregisterMenuCommand(id));
    const changed = key => { GM_setValue('rnm_' + key, S[key]); memo.clear(); buildMenu(); sweep(); };
    const toggle = (key, label) => GM_registerMenuCommand(`${label}: ${S[key] ? 'ON' : 'OFF'} (tap to switch)`, () => { S[key] = !S[key]; changed(key); });
    menuIds = [
      toggle('on', 'Hide MAGA posts'),
      toggle('policies', 'Include policies (tariffs, ICE raids, DOGE...)'),
      toggle('linked', 'Include Musk, Rogan and Thiel'),
      GM_registerMenuCommand('Add your own names or words', () => {
        const w = prompt('Also hide posts containing (separate with commas):', S.words);
        if (w !== null) { S.words = w; changed('words'); }
      }),
      GM_registerMenuCommand('How many were hidden?', () => alert(`Posts hidden since this page loaded: ${hiddenIds.size}`)),
    ];
  }

  /* ---------------- the lists ---------------- */
  // distinctive names, matched anywhere (checked December 2026)
  const PEOPLE = [
    // family and inner circle
    'melania', 'ivanka', 'jared kushner', 'susie wiles', 'stephen miller', 'karoline leavitt', 'steven cheung', 'tom homan',
    'peter navarro', 'kevin hassett', 'steve witkoff', 'dan scavino', 'boris epshteyn', 'corey lewandowski', 'alina habba',
    // administration, now and earlier this term
    'j\\.? ?d\\.? vance', 'marco rubio', 'scott bessent', 'bessent', 'hegseth', 'todd blanche', 'pam bondi', 'doug burgum', 'brooke rollins',
    'lutnick', 'keith sonderling', 'lori chavez deremer', 'rfk,? jr', 'robert f\\.? kennedy,? jr', 'sean duffy', 'linda mcmahon',
    'markwayne mullin', 'kristi noem', 'noem', 'lee zeldin', 'russ(ell)? vought', 'jay clayton', 'john ratcliffe', 'tulsi gabbard', 'jamieson greer',
    'kelly loeffler', 'mike waltz', 'elise stefanik', 'kash patel', 'dan bongino', 'bongino', 'dr\\.? oz', 'mehmet oz', 'jeanine pirro',
    'harmeet dhillon', 'greg(ory)? bovino', 'lindsey halligan', 'brendan carr', 'kari lake', 'tammy bruce',
    // politicians
    'marjorie taylor greene', 'lauren boebert', 'boebert', 'matt gaetz', 'gaetz', 'jim jordan', 'ted cruz', 'josh hawley', 'tommy tuberville',
    'lindsey graham', 'desantis', 'greg abbott', 'ken paxton', 'vivek ramaswamy', 'rudy giuliani', 'giuliani', 'michael flynn', 'roger stone',
    // media and influencers
    'steve bannon', 'charlie kirk', 'erika kirk', 'tucker carlson', 'candace owens', 'nick fuentes', 'laura loomer', 'posobiec', 'benny johnson',
    'bruesewitz', 'sean hannity', 'laura ingraham', 'jesse watters', 'greg gutfeld', 'mark levin', 'ben shapiro', 'matt walsh', 'megyn kelly',
    'tim pool', 'steven crowder', 'dinesh d souza', 'alex jones', 'mike lindell', 'chaya raichik', 'libs of tiktok', 'milo yiannopoulos',
  ];
  // surnames that are also ordinary words or shared names: only with a capital letter
  const SURNAMES = /(?<!Paulina )\bRubio\b|\bVance\b(?! Joy)|\bLoomer\b|\bBannon\b/g;
  // common names that only count next to a sign that it's the politician
  const SHARED = /\b(chris wright|scott turner|doug collins|mike johnson|speaker johnson|ed martin|john thune)\b/gi;
  const POLITICS = /\b(secretary|speaker|republicans?|gop|congress|senate|senator|white house|administration|house vote)\b/i;

  const MOVEMENT = [
    'maga', 'make america great again', 'america first', 'mar a lago', 'truth social', 'turning point usa', 'tpusa', 'proud boys', 'oath keepers',
    'qanon', 'january 6(th)?', 'jan\\.? 6(th)?', 'j6ers?', 'stop the steal', 'project 2025', 'heritage foundation', 'groypers?', 'newsmax', 'breitbart',
  ];
  const POLICIES = [
    'department of government efficiency', 'one big beautiful bill', 'big beautiful bill', 'mass deportations?', 'liberation day tariffs?', 'reciprocal tariffs?',
    'department of war', 'secretary of war', 'make america healthy again', 'remain in mexico', 'muslim ban', 'travel ban', 'border wall', 'build the wall',
    'birthright citizenship', 'alligator alcatraz', 'cecot', 'alien enemies act', 'schedule f', 'drill,? baby,? drill', 'save america act', 'save act',
    'gulf of america', 'annex(ing)? (canada|greenland)', '51st state', 'golden dome', 'trade war', 'gold card visas?',
    'ice (agents?|raids?|officers?|detention|detainees?|detains?|detained|arrests?|arrested|facility|facilities|deport\\w*|protests?|shooting)', 'abolish ice', 'anti ice',
  ];
  const DOGE = /\bDOGE\b/g, CRYPTO = /\b(crypto|coins?|dogecoin|shib|btc|bitcoin|wallet|hodl)\b/i;
  // not the kind you get from an energy or phone company
  const TARIFFS = /\btariffs\b|\btariff (war|threats?|refunds?|policy|hikes?|rates? on)\b/gi;
  const BILLS = /\b(energy|electric\w*|gas|octopus|ofgem|agile|kwh|ev|tracker|sim|mobile|broadband|feed in|smart meter|water)\b/i;
  const LINKED = ['elon', 'elon musk', 'joe rogan', 'peter thiel'];
  const MUSK = /\bMusk\b(?! (ox|deer|oil|scent|perfume|melon))/g;

  // subreddits that are about it from top to bottom
  const SUBS = /trump(?!et)|the_?donald|^(r\/)?(maga|conservative|conservatives|walkaway|project2025|jdvance|benshapiro|stevencrowder|louderwithcrowder|tucker_carlson)$/i;

  const list = a => new RegExp(`(?<![a-z0-9])(?:${a.join('|')})(?![a-z0-9])`, 'gi');
  const PEOPLE_RE = list(PEOPLE), MOVEMENT_RE = list(MOVEMENT), POLICIES_RE = list(POLICIES), LINKED_RE = list(LINKED);

  /* ---------------- is it about them? ---------------- */
  const NOT_HIM = /\b(judd[\s_-]+trump|trump[\s_-]+(cards?|suits?)|no[\s_-]?trumps?(?=\s+(bid|contract|hand|opening)))\b/gi;
  // "trump" but not trumpet, trumped, trumping or the verb "trumps"
  const TRUMP = /(?<![a-z])(?:real)?(?:donald[\s_.-]*(?:j[\s_.-]*)?)?trump(?!et|ed(?![a-z])|ing(?![a-z])|s(?![a-z]))/gi;
  const OTHER_NAMES = /(?:^|\b(?:the|donald|president)\s+)trumps\b|\b(?:drumpf|djt|potus\s*4[57])\b/gi;
  const SNOOKER = /\bsnooker\b/i;

  // "Mar-a-Lago", "D’Souza" and "anti-ICE" all become plain words with spaces
  const plain = t => t.replace(/[-_/’'\s]+/g, ' ');
  function ownWords() {
    const w = S.words.split(',').map(x => plain(x).trim()).filter(Boolean).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    return w.length ? list(w) : null;
  }
  function mentions(text) {
    const t = plain((text || '').replace(NOT_HIM, ' '));
    const n = re => (t.match(re) || []).length;
    let c = n(PEOPLE_RE) + n(MOVEMENT_RE) + n(SURNAMES);
    if (!SNOOKER.test(t) || /donald/i.test(t)) c += n(TRUMP) + n(OTHER_NAMES);   // Judd again
    if (POLITICS.test(t)) c += n(SHARED);
    if (S.policies) {
      c += n(POLICIES_RE);
      if (!CRYPTO.test(t)) c += n(DOGE);
      if (!BILLS.test(t)) c += n(TARIFFS);
    }
    if (S.linked) c += n(LINKED_RE) + n(MUSK);
    const own = ownWords();
    return own ? c + n(own) : c;
  }

  const memo = new Map();   // posts are looked at again and again as the page changes
  function isAbout(d) {
    const key = [d.sub, d.title, d.flair, d.url, d.text].join('\n');
    if (!memo.has(key)) { if (memo.size > 3000) memo.clear(); memo.set(key, judge(d)); }
    return memo.get(key);
  }
  function judge({ sub = '', title = '', flair = '', url = '', text = '' }) {
    if (SUBS.test(sub)) return true;
    if (/snooker/i.test(sub) && !/donald/i.test(title)) return false;
    if (S.policies && /dogecoin|crypto/i.test(sub)) title = title.replace(DOGE, ' ');
    if (mentions(title) || mentions(flair) || mentions(url.replace(/[-_/+]|%20/g, ' '))) return true;
    return mentions(text) >= 2;   // one passing mention in the body doesn't make a post about them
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
  const MARK = 'data-no-maga';
  function setHidden(el, hide, id) {
    if (hide) { hiddenIds.add(id); if (!el.hasAttribute(MARK)) el.setAttribute(MARK, ''); }
    else if (el.hasAttribute(MARK)) el.removeAttribute(MARK);
  }
  function addStyle() {
    if (document.getElementById('rnm-style')) return;
    const st = document.createElement('style');
    st.id = 'rnm-style';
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
