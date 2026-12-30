# Local saves, sharing and live services

## Playing alone

No account is needed. The game and site download their code and assets, including the fonts, from the site host. The one exception is a script from bloodhog.com on the website, not in the game. With it, the website counts visitors, page views and clicks on Play. For that it stores nothing in your browser. It keeps the page, the site you came from, your country and your kind of browser and device. The server turns your IP address and full browser name into a code that changes every day, and keeps neither of them. The game has no analytics SDK, advertising or background score submission. The site's host can see ordinary web requests. The public release is served by [GitHub Pages](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).

| Local store | What it holds |
| --- | --- |
| Browser local storage, `uprift.player.v1` | Settings, input mappings, outfit, campaign return point, totals, discoveries, achievements and up to 400 results |
| Browser local storage, `uprift.studio.1`, `uprift.studio.2.*` and `uprift.studio.current` | Original and new Route Studio projects and the last opened local route |
| IndexedDB, `uprift-v1` | The latest eligible ghost, including its timing and poses |
| Memory in the play tab | Short replay journal, live control state, current trial, open editor history and any active chat session |
| Browser cache storage, when enabled | The downloaded game, fonts, kit thumbnails and music for offline use |

These stores are scoped to the site in this browser profile. They do not automatically transfer between devices. Storage restrictions and eviction can make data temporary. Export a ghost or route file before clearing site data. Removing an offline copy under Gameplay deletes the game cache only. Clearing the site's browser data also removes settings and runs.

The offline copy is optional. It registers a worker scoped to the play page, caches a list of first-party game resources and updates through the browser's worker lifecycle. Before putting a new file in storage, the browser checks its contents against the release manifest. A failed download gets two retries. Incomplete updates leave a previous offline copy intact. Site pages, scores, Twitch authorisation and player files stay outside this cache. The game can be opened from the play page offline after installation finishes.

## What leaves the browser

- **Copy play link** puts the whole compressed challenge after `#route=` in a URL. The fragment is read by the game. Anyone who receives it can inspect the course, including its title. Never include personal information. **Download** and **Save ghost** create files on the player's device.
- Selecting **Community** or **Browse player routes** reads recent public issues from [the game's repository](https://github.com/nearbycoder/uprift/issues) through the GitHub API. These reads omit credentials and referrers. GitHub receives a network request. The results are held for the lifetime of the page. **Load older posts** fetches another page.
- Selecting **Review on GitHub** sends the prepared title and, for short drafts, the body to GitHub in a form URL. It can also appear in browser history. GitHub sign-in is required to post. Only the player can submit the form. Long route bodies can be copied into the same form. Reviews and submissions use GitHub's service and policies.
- Published runs include the GitHub handle, courier name, mode, difficulty, assistance, seed, drop limit, time, falls, height and score. They contain no ghost, local profile or device data. Published routes include the public handle, route title, spawn and obstacle data. Other people can copy public content.
- Scores are **self-reported**. A strict parser screens malformed values and groups by rules, seed or drop limit. It does not authenticate times. Only matching open issues are listed. Closing an issue takes it off the board after a fresh read. Closing does not delete the public conversation.

## Optional Twitch voting

Voting is off by default. It runs only after a player opens Stream tools and authorises a Twitch account. The public game does not ship an app credential. For the hosted version, register a Twitch application with this exact redirect URL.

~~~text
https://nearbycoder.github.io/uprift/twitch.html
~~~

When self-hosting, register the callback displayed in Stream tools. Serve the page over HTTPS or localhost. Use a **public client ID**. Never paste a client secret, password, cookie or access token into the game, repository or issue tracker.

1. Open **Pause → Stream tools**. Copy the displayed redirect URL into your Twitch developer application's allowed redirect list. Enter its public client ID.
2. Authorise your own account in the Twitch popup. The game requests only `user:read:chat`. The callback clears its URL and sends the ephemeral token to the opening session over a same-origin channel.
3. The browser validates the session with Twitch and subscribes to chat on that account's own channel over EventSub. The integration sends no chat messages. It processes chat in memory, discards message text and retains each voter's last valid choice by account ID during the poll.
4. Enable at least two options. Start a 30-second poll. The HUD displays the active options and tally. For 35 seconds the winning effect can change lighting, weather, a ribbon or an optional bridge. Eligible commands are `!sun`, `!dusk`, `!rain`, `!ribbon` and `!bridge`. A run affected by a vote is unranked. Competitive modes block voting.
5. Cancel the poll or disconnect to remove the effect. Disconnect closes the live connection and clears the local session. Twitch manages the application grant. Use your Twitch account's Connections settings to revoke that grant.

See Twitch's [OAuth flows](https://dev.twitch.tv/docs/authentication/getting-tokens-oauth/), [token validation](https://dev.twitch.tv/docs/authentication/validate-tokens/), [EventSub WebSockets](https://dev.twitch.tv/docs/eventsub/handling-websocket-events/) and [chat events](https://dev.twitch.tv/docs/eventsub/eventsub-subscription-types/#channelchatmessage).
