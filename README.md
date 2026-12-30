# Reddit No Spam

Tampermonkey userscript that cleans up Reddit in a phone browser. Each part can be switched on or off in Tampermonkey's menu (on a Reddit page):

- **App pop-ups** (on): removes the "open in app" / "get the app" pop-ups, bottom sheets and buttons, and unlocks scrolling if a pop-up froze the page.
- **Promoted posts & ads** (on): hides promoted posts in the feed, ads between comments and in the sidebar, including ones that only show a small "Promoted" or "Sponsored" tag.
- **Suggested posts & boxes** (off): hides posts labelled "Suggested for you", "Because you visited…" and similar, and boxes like "Popular communities" and "Trending today".

The menu also has "What was hidden on this page?".

It works with both new and old Reddit, and looks inside Reddit's shadow DOM. Posts are hidden, not deleted, so Reddit's own feed keeps working.

Install / update: https://timmul-sudo.github.io/reddit-no-spam/reddit-no-spam.user.js

## Reddit No MAGA

A separate script (it replaces Reddit No Trump) that hides posts about Trump, his administration, allied politicians and media figures, and signature policies. It checks the title, flair, subreddit name and link address, and hides a post on its body text only if there are two or more mentions. A post you open yourself stays visible.

It tries to leave lookalikes alone: Judd Trump, trump cards, energy tariffs, Dogecoin, Vance Joy, and people who share a politician's name.

Tampermonkey's menu has switches for the whole filter, for policies, and for Musk, Rogan and Thiel (all on), a box for your own names or words, and a count of what was hidden. The names and policies are lists near the top of the script.

Install / update: https://timmul-sudo.github.io/reddit-no-spam/reddit-no-maga.user.js
