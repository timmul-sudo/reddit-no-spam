# Reddit No Spam

Tampermonkey userscript that cleans up Reddit in a phone browser. Each part can be switched on or off in Tampermonkey's menu (on a Reddit page):

- **App pop-ups** (on): removes the "open in app" / "get the app" pop-ups, bottom sheets and buttons, and unlocks scrolling if a pop-up froze the page.
- **Promoted posts & ads** (on): hides promoted posts in the feed, ads between comments and in the sidebar, including ones that only show a small "Promoted" or "Sponsored" tag.
- **Suggested posts & boxes** (off): hides posts labelled "Suggested for you", "Because you visited…" and similar, and boxes like "Popular communities" and "Trending today".

The menu also has "What was hidden on this page?".

It works with both new and old Reddit, and looks inside Reddit's shadow DOM. Posts are hidden, not deleted, so Reddit's own feed keeps working.

Install / update: https://timmul-sudo.github.io/reddit-no-spam/reddit-no-spam.user.js

## Reddit No Trump

A separate script that hides posts about Donald Trump in feeds, subreddits and search. It checks the title, flair, subreddit name and link address, and hides a post on its body text only if he is mentioned twice or more. It ignores trumpets, trump cards, the verb "trumps" and Judd Trump. A post you open yourself stays visible.

Tampermonkey's menu has an on/off switch, an extra switch for MAGA, Mar-a-Lago and Truth Social posts (off), and a count of what was hidden.

Install / update: https://timmul-sudo.github.io/reddit-no-spam/reddit-no-trump.user.js
