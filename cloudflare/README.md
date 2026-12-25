# Publishing to Cloudflare

This deployment is https://geosick.rishikas.cv, a Cloudflare Workers static site named `geosick-rishikas`
(the upstream project runs at https://geosick.nikshith.cv). The host and Worker name are `DOMAIN`/`NAME` in `prepare.mjs`;
`public/robots.txt` and `public/sitemap.xml` carry the same host.

```bash
npm install
npx wrangler@4 login     # once per computer, opens the browser
npm run deploy
```

The exact deploy command is `npm run deploy` (from the repo root, logged in to the Cloudflare account that owns the
`rishikas.cv` zone). It builds the app, prepares `.cloudflare/` and publishes it. Pushing to GitHub does not publish anything.
To look before publishing, run `npm run build`, `node cloudflare/prepare.mjs`, then `npx wrangler@4 dev --config .cloudflare/wrangler.json`.

| File | What it does |
|---|---|
| `prepare.mjs` | Copies `dist/`, splits files Cloudflare would refuse (over 25 MiB), writes the security and cache headers and the Wrangler settings |
| `worker.js` | Joins the split files again when a browser asks for one, answers missing files with 404 and any other address with the app's page |

`public/sw.js` clears the copy that the previous site saved in visitors' browsers. Keep it: without it, returning visitors would go on seeing the old site.

**Domain:** the `geosick` DNS record must be set to **Proxied** in Cloudflare; the site is attached to `geosick.rishikas.cv/*` (zone `rishikas.cv`).

**Undo a bad release:** `npx wrangler@4 rollback --name geosick-rishikas`.
