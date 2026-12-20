# Reddit No Spam

Tampermonkey userscript that cleans up Reddit in a phone browser. Each part can be switched on or off in Tampermonkey's menu (on a Reddit page):

- **App pop-ups** (on): removes the "open in app" / "get the app" pop-ups, bottom sheets and buttons, and unlocks scrolling if a pop-up froze the page.
- **Promoted posts & ads** (on): hides promoted posts in the feed, ads between comments and in the sidebar, including ones that only show a small "Promoted" or "Sponsored" tag.
- **Suggested posts & boxes** (off): hides posts labelled "Suggested for you", "Because you visited…" and similar, and boxes like "Popular communities" and "Trending today".

The menu also has "What was hidden on this page?".

It works with both new and old Reddit, and looks inside Reddit's shadow DOM. Posts are hidden, not deleted, so Reddit's own feed keeps working.

Install / update: https://timmul-sudo.github.io/reddit-no-spam/reddit-no-spam.user.js
