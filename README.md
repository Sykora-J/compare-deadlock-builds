# Deadlock Build Compare

Put two or more Deadlock hero builds side by side and see exactly how they differ, in the look of the in-game shop.

### **[Open the app](https://sykora-j.github.io/deadlock-build-compare/)** · [See an example comparison](https://sykora-j.github.io/deadlock-build-compare/#b=204894,360732)

It is free, needs no account, and works in the browser on desktop and mobile.

![Deadlock Build Compare: two builds side by side with their differences outlined](public/share.png)

## Why

There are many builds for every hero, and the differences are hard to spot when you flip between them. This tool answers questions like:

- Which items do these builds agree on, and which are one author's own choice?
- Do they buy the same items in a different order?
- Which ability does each build unlock and max first?
- What does each author say about the same item?

## How to use it

1. Click **Add build**.
2. Type a build ID, or search by name or hero. The ID is shown next to every search result.
3. Add another build. You can compare up to 8 at once.
4. Choose which one is the **base**. Every other build is compared with it.

The address bar always holds the current comparison, so copy the link to share or bookmark it.

### What the marks mean

| Mark | Meaning |
| --- | --- |
| No mark | Same item in the matching place |
| **−** red | Only in the base build |
| **+** green | Not in the base build |
| **⇄** | In both builds, but in another section or position |
| **◐** | With 3 or more builds: in the base and only some of the others |

## The views

| View | What it shows |
| --- | --- |
| **Builds** | The full builds as in the game, with matching sections lined up and the ability order at the end. **Ignore sections** shows all core items in order, then all optional ones. On wide screens, Quick Buy sits beside it. |
| **Item diff** | Every item on its own line, section by section |
| **Quick Buy** | The purchase order, compared like a code diff |
| **Abilities** | When each ability is unlocked and upgraded, as a grid and step by step |
| **Annotations** | All the authors' notes next to each other |
| **Stats** | Shared items, number of annotated items, core cost, tiers, weapon/vitality/spirit split, active items and more |

Point at an item or ability, or tap it on mobile, to see its details and the authors' notes.

## How the comparison works

**Sections are matched by content, not by name.** Authors name their sections freely and in any language, so "Lane" and "Early game" have to be recognised as the same thing. Core sections are lined up in purchase order, and optional ones by their shared items, item tiers and types. Very unusual builds can still be paired oddly.

**One extra item does not make everything look different.** Like `git diff`, the order comparison keeps the longest common sequence in place and marks only what was really added, removed or moved.

**Quick Buy is worked out, not downloaded.** Builds do not store it. The app takes the core sections in order and puts component items before the items they build into. This can differ slightly from the game.

**Ability order** uses the first unlock and first upgrades of each ability, because saved builds often contain leftovers from older versions after that.

## Privacy

There are no accounts, ads, analytics or cookies. The app has no server of its own: your browser loads builds and images directly from [deadlock-api.com](https://deadlock-api.com). The item list and images are kept in your browser, so return visits are fast and put little load on the API. Details are on the [privacy page](https://sykora-j.github.io/deadlock-build-compare/privacy.html).

## Feedback

Found a bug, or two sections that should have been matched? [Open an issue](https://github.com/Sykora-J/deadlock-build-compare/issues) and include the link to your comparison.

## Run it yourself

You need [Node.js](https://nodejs.org) (current LTS version).

```sh
git clone https://github.com/Sykora-J/deadlock-build-compare.git
cd deadlock-build-compare
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts a local development server |
| `npm test` | Tests the comparison logic |
| `npm run check` | Checks types |
| `npm run build` | Builds the static site into `dist/` |

It is built with [Svelte](https://svelte.dev), TypeScript and [Vite](https://vite.dev). The comparison logic is in [`src/lib/diff.ts`](src/lib/diff.ts), and everything that talks to the API is in [`src/lib/api.ts`](src/lib/api.ts).

<details>
<summary><b>Host your own copy</b></summary>

**GitHub Pages:** fork the repository, enable workflows in the Actions tab, and set Settings > Pages > Source to "GitHub Actions". Every push to `main` is then tested and published.

**Your own server:** set the public address, build, and serve `dist/` as static files over HTTPS. `SITE_URL` fills in the search engine and link preview tags, `REPO_URL` the contact link. Both are optional.

```sh
# Linux, macOS
SITE_URL=https://example.com/ REPO_URL=https://github.com/you/repo npm run build
```

```powershell
# Windows PowerShell
$env:SITE_URL='https://example.com/'; $env:REPO_URL='https://github.com/you/repo'; npm run build
```

The page carries its own Content Security Policy. A server can also send headers that a page cannot set itself, for example in nginx:

```nginx
add_header X-Content-Type-Options nosniff always;
add_header Content-Security-Policy "frame-ancestors 'none'" always;
add_header Strict-Transport-Security "max-age=31536000" always;
```

</details>

## Credits and licence

- Build data and images come from the community-run [Deadlock API](https://deadlock-api.com). If you find this useful, consider [supporting them](https://github.com/sponsors/raimannma).
- The builds are made by Deadlock players.
- The code is under the [MIT licence](LICENSE). Fonts and libraries keep [their own licences](public/licenses.txt).

This is an unofficial, non-commercial fan project, not affiliated with or endorsed by Valve. Deadlock and all game content belong to Valve Corporation and are not covered by the MIT licence. Valve allows fan use of its content for non-commercial purposes only, so please keep copies free of ads, payments and paywalls.
