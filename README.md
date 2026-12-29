# Deadlock Build Compare

Compare two or more Deadlock hero builds side by side, in the look of the in-game shop. Runs entirely in the browser on data from [deadlock-api.com](https://deadlock-api.com).

```
npm install
npm run dev      # local development
npm test         # diff logic tests
npm run check    # types
npm run build    # static site in dist/, host it anywhere
```

## How it works

- **Matching categories** (`src/lib/diff.ts`): authors name categories freely, in any language, so they are paired by content. Core categories are aligned in purchase order. Optional ones pair up by shared items, item tier and slot.
- **Quick Buy**: builds do not store it, so it is derived like the game does: core categories in order, with components inserted before the items built from them. The diff keeps the longest common order in place, so one insertion does not mark everything after it as moved.
- **Ability order**: the first unlock and first 1/2/5-point upgrade of each ability. Stored orders often carry leftovers from older versions after that.
- **API use** (`src/lib/api.ts`): items and heroes are two requests, cached for a day. Opening a build by ID is one request. Adding one from search is none, because results already contain whole builds.
- A comparison lives in the URL, for example `#b=204894,360732&view=quick`.

## Hosting

**GitHub Pages:** push to a public repository, then set Settings > Pages > Source to "GitHub Actions". The workflow tests, builds and deploys every push to `main`.

**Your own server:** build with the public address, then serve `dist/` as static files over HTTPS.

```
SITE_URL=https://example.com/ REPO_URL=https://github.com/you/repo npm run build
```

The page carries its own Content Security Policy. A server can also send headers that a page cannot set itself:

```nginx
add_header X-Content-Type-Options nosniff always;
add_header Content-Security-Policy "frame-ancestors 'none'" always;
add_header Strict-Transport-Security "max-age=31536000" always;
```

## Legal

Unofficial, non-commercial fan project, not affiliated with or endorsed by Valve. Game content belongs to Valve Corporation. Valve licenses fan use of its content for non-commercial purposes only, so do not add ads, payments or paywalls. Code is under the [MIT licence](LICENSE), third-party notices are in [licenses.txt](public/licenses.txt).
