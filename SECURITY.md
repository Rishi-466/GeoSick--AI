# Security

Please report a security problem privately through GitHub security advisories:
[Report a vulnerability](https://github.com/nikshith-nooka/GeoSick--AI/security/advisories/new).
Do not open a public issue for it.

What GeoSick is, for scoping a report: a static site on Cloudflare Workers with no accounts, no server-side data and
no API keys. Photos, symptoms and prescriptions are read in the browser; saved data stays in the browser's storage.
The only outside services it calls are Open-Meteo, OpenStreetMap (Nominatim, Overpass) and the WHO news feed.

The live site sends a Content-Security-Policy without `unsafe-inline` or `unsafe-eval`, HSTS, `nosniff`,
a Referrer-Policy, a Permissions-Policy and `frame-ancestors 'self'` (see `cloudflare/prepare.mjs`).
