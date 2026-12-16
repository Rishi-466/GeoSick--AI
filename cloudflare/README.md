# Publishing to Cloudflare

The live site is https://geosick.nikshith.cv, a Cloudflare Workers static site named `nikshith-geosick`.

```bash
npm install
npx wrangler@4 login     # once per computer, opens the browser
npm run deploy
```

`deploy` builds the app, prepares `.cloudflare/` and publishes it. Pushing to GitHub does not publish anything.
To look before publishing, run `npm run build`, `node cloudflare/prepare.mjs`, then `npx wrangler@4 dev --config .cloudflare/wrangler.json`.

| File | What it does |
|---|---|
| `prepare.mjs` | Copies `dist/`, splits files Cloudflare would refuse (over 25 MiB), writes the security and cache headers and the Wrangler settings |
| `worker.js` | Joins the split files again when a browser asks for one, answers missing files with 404 and any other address with the app's page |

`public/sw.js` clears the copy that the previous site saved in visitors' browsers. Keep it: without it, returning visitors would go on seeing the old site.

**Domain:** the `geosick` DNS record must be set to **Proxied** in Cloudflare; the site is attached to `geosick.nikshith.cv/*`.

**Undo a bad release:** `npx wrangler@4 rollback --name nikshith-geosick`.
