# Deploying GridLens

GridLens is a static, client-side app (no backend, no environment variables,
no secrets): `npm run build` produces a `dist/` folder that any static host
can serve.

## gridlens.org (GitHub Pages)

1. `.github/workflows/deploy.yml` builds `dist/` (job `build`) and deploys it
   to GitHub Pages (job `deploy`) on every push to `main`, or by hand via
   "Run workflow". If only the deploy fails, "Re-run failed jobs" reuses
   the build.
2. `public/CNAME` contains `gridlens.org`; Vite copies `public/` into
   `dist/` unchanged, so Pages picks up the custom domain from the artifact.
3. One-time repo setting (admin): Settings → Pages → **Source** "GitHub
   Actions", **Custom domain** `gridlens.org`, then "Enforce HTTPS" once DNS
   resolves.
4. DNS at the registrar (an apex domain, so A records, not a CNAME):

   | Type | Host | Value |
   |---|---|---|
   | A | @ | 185.199.108.153 |
   | A | @ | 185.199.109.153 |
   | A | @ | 185.199.110.153 |
   | A | @ | 185.199.111.153 |
   | AAAA (optional) | @ | 2606:50c0:8000::153, 2606:50c0:8001::153, 2606:50c0:8002::153, 2606:50c0:8003::153 |
   | CNAME (optional) | www | open-energy-transition.github.io |

   Check with `dig gridlens.org +noall +answer`.

## Other hosts

Build command `npm run build`, output directory `dist`, no environment
variables. Serving from a sub-path (`<org>.github.io/gridlens/`) needs
`base: '/gridlens/'` in `vite.config.ts`.

## Publishing a dataset update

The data is part of the build: `vite.config.ts` turns
`src/data/catalogue.json` into content-hashed JSON files in `dist/assets/`
and prerenders the home page's headline numbers from it. A dataset change
goes live when it is merged to `main` (after `npm run sync-data`); there is
no database to update separately.
