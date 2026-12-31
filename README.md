# Straw Hat Monkeys BloxFruitTrades

A fan-made Blox Fruits trading companion.

## Selected value source
**Blox Fruits Values by Gameful** — https://bloxfruitsvalues.com/value-list

This is the project's only selected value provider. We will not combine values from other sites, average competing lists, or invent market movements.

## Integration status
- The website currently has its visual foundation and a preliminary discovery list.
- Live Gameful values and images are **not connected yet**.
- Gameful's Terms of Service require an authorized API key or data feed for automated access and reuse of its value data. Automated scraping, systematic copying of its value list, and using that data to run another value list or trade calculator are not permitted without written permission.
- Do not add a scraper or call undocumented internal endpoints.
- Once Gameful grants access, configure the approved feed through a server-side adapter (for example, a Cloudflare Worker). Keep credentials out of browser JavaScript and GitHub.
- The 60-second refresh is a target for checking the authorized feed, not a promise that Gameful changes its values every minute. Update the displayed values only when the provider publishes a new value.

## Current limitations
- The discovery list is preliminary and is not certified complete or fully up to date.
- Values, demand, trends and item images are not live.
- The trade analyzer is not yet active because it must use verified source values and must not guess missing values.

## Run locally
Open `index.html` in a browser, or serve the repository with any static web server.

## Enable GitHub Pages
In the repository, open **Settings → Pages**. Select **Deploy from a branch**, choose `main` and `/(root)`, then save.

## Disclaimer
Independent fan project. Not affiliated with Roblox, Gamer Robot Inc. or Gameful.


## Gameful sync worker

The worker/ folder contains the Cloudflare Worker snapshot service. Create a KV namespace, put its ID in worker/wrangler.toml, deploy it, and add the * * * * * cron trigger. The worker caches the official Blox Fruits value-list HTML every minute and serves the snapshot at /source. The browser-side item parser still needs to be connected and verified against current Gameful markup before live values or new items can be marked synchronized.
