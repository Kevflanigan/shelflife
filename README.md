# ShelfLife

Read, reflect, remember. A lightweight personal library for quotes and lessons from books, shows, films and articles, with a log of how you applied them.

- Plain static site: everything is in the top level of this repo (no build step, no dependencies to install).
- Data is saved in the browser (`localStorage`) on each device. It does not sync. Use "Your data" in the app to export and import backups.

## Deploy to Cloudflare (Workers static assets)
1. Push this repo to GitHub.
2. Cloudflare dashboard > Workers & Pages > Create > connect the GitHub repo.
3. Build command: leave blank. Deploy command: `npx wrangler deploy` (default).
4. Open the `*.workers.dev` address it gives you, then on a phone use Add to Home Screen / Install.

## Run locally
Open `index.html` in a browser, or run `npx wrangler dev`.
