# Straw Hat Monkeys BloxFruitTrades

A fan-made Blox Fruits trading intelligence hub.

## Current build
- Premium responsive dark interface with subtle motion and hover effects.
- Searchable discovery catalog for fruits, permanent fruits, limiteds/skins, gamepasses and scrolls.
- Market source reference panel and trade-analyzer interface foundation.
- No fabricated market values: values and item images remain unverified until source integrations are implemented.

## Run locally
Open `index.html` in a browser, or serve the repository with any static web server.

## Enable GitHub Pages
In the repository, open **Settings → Pages**. Select **Deploy from a branch**, choose `main` and `/(root)`, then save.

## Important data policy
The item list is a discovery index, not yet a certified complete list of everything tradable in the current game build. Trading eligibility, limited variants, gamepasses and scrolls must be verified against current in-game rules and reliable sources. Community values are not official developer prices. Do not treat two sites that copy the same underlying dataset as independent sources.

## Planned production architecture
- GitHub Pages frontend.
- Cloudflare Worker API and scheduled refresh.
- Persistent cache plus historical value snapshots.
- Source adapters with freshness, provenance, confidence and outlier checks.
- Current, verified item art; never substitute an outdated rework image.
- Trade analyzer that refuses to score an item when its value is missing or stale.

## Disclaimer
Independent fan project. Not affiliated with Roblox or Gamer Robot Inc. Blox Fruits and related marks belong to their respective owners.
