<script lang="ts">
  import { loadBuild, loadDb, MAX_BUILDS, type Build, type Db } from './lib/api'
  import AbilityGrid from './lib/AbilityGrid.svelte'
  import Browser from './lib/Browser.svelte'
  import BuildsView from './lib/BuildsView.svelte'
  import DiffRows from './lib/DiffRows.svelte'
  import { abilitySteps, alignSequences, buildStats, itemDiff, matchCategories, quickBuy, withoutSections } from './lib/diff'
  import NotesView from './lib/NotesView.svelte'
  import StatsView from './lib/StatsView.svelte'
  import Tooltip from './lib/Tooltip.svelte'

  const VIEWS = [
    { id: 'builds', label: 'Builds', color: '#5da9b9', icon: 'M12 2l3 6.6 7 .8-5.200 4.900 1.500 7.100L12 17.800 5.700 21.400l1.500-7.100L2 9.400l7-.8z' },
    { id: 'items', label: 'Item diff', color: '#b2b2b0', icon: 'M3 4h7v4H3zm11 0h7v4h-7zM3 10h7v4H3zm11 0h7v4h-7zM3 16h7v4H3zm11 0h7v4h-7z' },
    { id: 'quick', label: 'Quick Buy', color: '#e7b107', icon: 'M2 3h4l1 3h15l-3 9H8L5 5H2zm6 14a2 2 0 110 4 2 2 0 010-4zm10 0a2 2 0 110 4 2 2 0 010-4z' },
    { id: 'abilities', label: 'Abilities', color: '#e2703f', icon: 'M12 1l3 5h-2v4.100A2 2 0 0113.900 11H18V9l5 3-5 3v-2h-4.100a2 2 0 01-.9.900V18h2l-3 5-3-5h2v-4.100a2 2 0 01-.9-.9H6v2l-5-3 5-3v2h4.100a2 2 0 01.9-.9V6H9z' },
    { id: 'notes', label: 'Annotations', color: '#b966df', icon: 'M2 3h20v13H11l-5 5v-5H2z' },
    { id: 'stats', label: 'Stats', color: '#a5cd3b', icon: 'M3 12h4v9H3zm7-9h4v18h-4zm7 6h4v12h-4z' },
  ]

  let db = $state.raw<Db>()
  let builds = $state.raw<Build[]>([])
  let baseId = $state<number>()
  let view = $state('builds')
  let flat = $state(false)
  let dockOpen = $state(localStorage.getItem('build-compare-dock') !== 'closed')
  let browsing = $state(false)
  let error = $state('')
  let innerWidth = $state(1280)
  let stageWidth = $state(1000)

  // A comparison lives in the URL hash, so it can be shared and bookmarked: #b=1,2&base=2&view=quick
  async function readUrl() {
    const q = new URLSearchParams(location.hash.slice(1))
    error = ''
    try {
      db ??= await loadDb()
      const ids = [...new Set((q.get('b') ?? '').split(',').map(Number).filter(Boolean))].slice(0, MAX_BUILDS)
      const loaded = await Promise.allSettled(ids.map(loadBuild))
      builds = loaded.flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
      error = loaded.flatMap((r) => (r.status === 'rejected' ? r.reason.message : [])).join(' ')
      baseId = Number(q.get('base')) || undefined
      if (VIEWS.some((v) => v.id === q.get('view'))) view = q.get('view')!
      flat = q.has('flat')
    } catch (e) {
      error = (e as Error).message
    }
  }
  const ready = readUrl()

  function writeUrl() {
    const q = [`b=${builds.map((b) => b.id)}`, base ? `base=${builds[base].id}` : '', view !== 'builds' ? `view=${view}` : '', flat ? 'flat=1' : '']
    history.replaceState(null, '', builds.length ? '#' + q.filter(Boolean).join('&') : location.pathname)
  }

  /** Returns an error message, or '' when the build was added. */
  async function add(id: number) {
    if (builds.length >= MAX_BUILDS) return `You can compare up to ${MAX_BUILDS} builds at once.`
    try {
      const build = await loadBuild(id)
      if (!builds.includes(build)) builds = [...builds, build]
    } catch (e) {
      return (e as Error).message
    }
    if (builds.length > 1) browsing = false
    writeUrl()
    return ''
  }
  function remove(id: number) {
    builds = builds.filter((b) => b.id !== id)
    writeUrl()
  }
  function setBase(id: number) {
    baseId = id
    writeUrl()
  }
  function setView(id: string) {
    view = id
    writeUrl()
  }

  function toggleFlat() {
    flat = !flat
    writeUrl()
  }
  function toggleDock() {
    dockOpen = !dockOpen
    localStorage.setItem('build-compare-dock', dockOpen ? 'open' : 'closed')
  }

  const base = $derived(Math.max(0, builds.findIndex((b) => b.id === baseId)))
  const items = $derived(db?.items ?? new Map())
  const rows = $derived(builds.length ? matchCategories(builds, base, items) : [])
  const flatBuilds = $derived(builds.map(withoutSections))
  const flatRows = $derived(flat ? [0, 1].map((i) => ({ cats: flatBuilds.map((b) => b.categories[i]) })).filter((r) => r.cats.some((c) => c.mods.length)) : [])
  const stats = $derived(builds.map((b) => buildStats(b, items)))
  const quick = $derived(builds.length ? alignSequences(builds.map((b) => quickBuy(b, items)), base) : [])
  const abilities = $derived(builds.length ? alignSequences(builds.map((b) => abilitySteps(b, db?.heroes.get(b.heroId))), base) : [])
  const docked = $derived(innerWidth >= 1700 && view === 'builds' && builds.length < 4)

  const colWidth = $derived(Math.max(stageWidth / Math.max(1, builds.length), 176))
  const columns = $derived(Math.max(3, Math.floor((colWidth - 36) / (innerWidth < 700 ? 54 : 70))))
  const noteIds = $derived(builds.map((b) => new Set(b.categories.flatMap((c) => c.mods.filter((m) => m.note).map((m) => m.id)))))

  /** Item diff inside one matched category. Items found elsewhere in the other build count as moved, not missing. */
  function categoryRows(row: (typeof rows)[number]) {
    const lists = row.cats.map((c) => [...new Set(c?.mods.map((m) => m.id))])
    return alignSequences(lists, base).map((line) =>
      line.map((cell, b) => (cell?.status === 'only' || cell?.status === 'some' ? { ...cell, status: itemDiff(builds, rows, row, b, base, cell.id).status } : cell)),
    )
  }
</script>

<svelte:window bind:innerWidth onhashchange={readUrl} />

<nav aria-label="Views">
  {#each VIEWS as v}
    <button class={{ active: view === v.id }} style:--tab={v.color} aria-pressed={view === v.id} onclick={() => setView(v.id)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={v.icon} /></svg><span>{v.label}</span>
    </button>
  {/each}
</nav>

<main>
  <div class="top">
    <h1><span>Deadlock</span> Build Compare</h1>
    <ul class="legend" aria-label="Legend">
      <li><b style="background:var(--removed)">−</b>only in base</li>
      <li><b style="background:var(--added)">+</b>not in base</li>
      <li><b style="background:#d9cfb6">⇄</b>moved</li>
      {#if builds.length > 2}<li><b style="background:#d9cfb6">◐</b>in some builds</li>{/if}
    </ul>
    {#if view === 'builds' && builds.length}
      <button class={['pill', 'toggle', { on: flat }]} aria-pressed={flat} onclick={toggleFlat}>Ignore sections</button>
    {/if}
    <button class="pill" disabled={!db} onclick={() => (browsing = true)}>+ Add build</button>
  </div>

  {#if error}<p class="error" role="alert">{error}</p>{/if}

  {#await ready}
    <p class="empty">Loading…</p>
  {:then}
    {#if !builds.length && db}
      <div class="empty">
        <h2>Compare Deadlock builds</h2>
        <p>Open two or more builds to see which items they share, what changed, and how the buy order differs.</p>
        <button class="pill" onclick={() => (browsing = true)}>Open Build Browser</button>
      </div>
    {:else if db}
      <div class={["layout", { docked, closed: !dockOpen }]}>
        {#if docked}
          <aside>
            <button class="docktoggle" aria-expanded={dockOpen} onclick={toggleDock}>
              <span>Quick Buy</span><i>{dockOpen ? '⟨ Minimize' : '⟩'}</i>
            </button>
            {#if dockOpen}<div class="grid rows" style:--n={builds.length} style:--min="150px"><DiffRows rows={quick} {base} {db} /></div>{/if}
          </aside>
        {/if}
        <div class={["scroll", { wide: builds.length * 188 > stageWidth }]} bind:clientWidth={stageWidth}>
          <div class="grid {view}" style:--n={builds.length} style:--min="176px">
            {#each builds as b, i (b.id)}
              <header class={['build', { isbase: i === base }]} style:grid-column={i + 1}>
                <div class="title">
                  <img src={db.heroes.get(b.heroId)?.icon} alt={db.heroes.get(b.heroId)?.name} crossorigin="anonymous" />
                  <h2 title={b.name}>{b.name}</h2>
                  <button class="x" aria-label="Remove {b.name}" onclick={() => remove(b.id)}>✕</button>
                </div>
                <p>
                  <button class={["base", { on: i === base }]} disabled={i === base} onclick={() => setBase(b.id)}>{i === base ? '★ BASE' : 'Set as base'}</button>
                  <span><b>{stats[i].unique}</b> items</span>
                  <span><b>{stats[i].annotated}</b> annotated</span>
                  {#if i !== base}<span><b>{stats[i].ids.filter((id) => stats[base].ids.includes(id)).length}</b> shared</span>{/if}
                </p>
              </header>
            {/each}
            {#if view === 'builds'}
              <BuildsView builds={flat ? flatBuilds : builds} {base} rows={flat ? flatRows : rows} {db} {columns} {flat} />
              <AbilityGrid {builds} {base} rows={abilities} {db} />
            {:else if view === 'abilities'}
              <AbilityGrid {builds} {base} rows={abilities} {db} />
              {#each builds as b, i (b.id)}<h3 class="catname" style:grid-column={i + 1}>Step by step</h3>{/each}
              <DiffRows rows={abilities} {base} {db} steps />
            {:else if view === 'quick'}<DiffRows rows={quick} {base} {db} notes={noteIds} />
            {:else if view === 'notes'}<NotesView {builds} {db} />
            {:else if view === 'stats'}<StatsView {builds} {base} {db} />
            {:else}
              {#each rows.filter((r) => r.cats.some((c) => c?.mods.length)) as row (row)}
                {#each row.cats as c, i}
                  <h3 class={["catname", { optional: c?.optional }]} style:grid-column={i + 1}>{c ? c.name || 'Unnamed' : '—'}{#if c?.optional}<small>OPTIONAL</small>{/if}</h3>
                {/each}
                <DiffRows rows={categoryRows(row)} {base} {db} notes={noteIds} />
              {/each}
            {/if}
          </div>
        </div>
      </div>
    {/if}
  {/await}
</main>

{#if db}
  <Tooltip {builds} {db} />
  <Browser {db} open={browsing} heroId={builds[0]?.heroId} added={builds.map((b) => b.id)} onadd={add} onclose={() => (browsing = false)} />
{/if}

<style>
  nav { position: fixed; z-index: 10; left: 0; top: 64px; display: grid; gap: 8px; width: 76px; }
  nav button {
    display: grid; justify-items: center; gap: 3px; width: 66px; padding: 10px 2px; color: #1a1410; background: var(--tab);
    font: 600 11px/1.1 var(--body); border-radius: 0 5px 5px 0; filter: brightness(0.72); transition: width 0.12s;
  }
  nav .active { width: 76px; filter: none; }
  nav svg { width: 26px; fill: currentColor; }
  main { padding: 0 12px 24px 88px; }
  .top { display: flex; align-items: center; gap: 20px; height: 56px; }
  h1 { font: 600 24px/1 var(--head); color: #fff3df; }
  .legend { display: flex; gap: 14px; margin: 0 auto 0 0; padding: 0; list-style: none; font: 500 13px/1 var(--body); color: #cfc3ae; }
  .legend b { display: inline-block; width: 16px; margin-right: 5px; text-align: center; line-height: 16px; color: #10130a; border-radius: 3px; }
  .error { margin-bottom: 10px; padding: 10px 14px; background: #7c2a24; border-radius: var(--r); font: 600 14px/1.4 var(--body); }
  .empty { display: grid; justify-items: center; gap: 14px; margin: 12vh auto; max-width: 460px; text-align: center; font: 500 16px/1.45 var(--body); color: #cfc3ae; }
  .empty h2 { font: 600 30px/1.1 var(--head); color: #fff3df; }

  .layout.docked { display: grid; grid-template-columns: minmax(330px, 24%) minmax(0, 1fr); gap: 16px; align-items: start; }
  .layout.docked.closed { grid-template-columns: 46px minmax(0, 1fr); }
  .closed aside { padding: 10px 6px; }
  .docktoggle { display: flex; justify-content: space-between; align-items: center; width: 100%; padding: 2px 4px 10px; font: 600 17px/1.2 var(--body); }
  .docktoggle i { font: 600 13px/1 var(--body); color: #cfc3ae; }
  .docktoggle:hover i { color: #fff; }
  .closed .docktoggle { flex-direction: row-reverse; justify-content: flex-end; gap: 10px; padding: 4px; writing-mode: vertical-rl; }
  .toggle { background: #0000; }
  .toggle.on { color: #1b1210; background: #d9cfb6; border-color: #d9cfb6; }
  aside { position: sticky; top: 8px; max-height: calc(100dvh - 16px); overflow: auto; padding: 10px; background: #61473a; border: 2px solid #534f4b; border-radius: 6px; scrollbar-width: thin; }
  .scroll { min-width: 0; }
  /* Only when needed: a scroll container would stop the build headers from sticking to the page. */
  .wide { overflow-x: auto; }
  .grid { display: grid; grid-template-columns: repeat(var(--n), minmax(var(--min), 1fr)); column-gap: 12px; }
  .grid:not(.builds) { row-gap: 2px; container-type: inline-size; }
  .grid.rows { column-gap: 4px; }

  .build { position: sticky; top: 0; z-index: 5; min-width: 0; padding: 8px 10px; background: var(--cyan); color: #10191c; border-radius: 6px 6px 0 0; }
  .isbase { background: #7cc6d6; box-shadow: inset 0 5px 0 var(--gold); outline: 2px solid var(--gold); }
  .grid:not(.builds) .build { margin-bottom: 6px; border-radius: 6px; }
  .title { display: flex; align-items: center; gap: 8px; }
  .title img { width: 34px; height: 34px; object-fit: contain; }
  .title h2 { flex: 1; min-width: 0; font: 600 19px/1.12 var(--head); overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
  .x { padding: 6px; font-size: 15px; }
  .build p { display: flex; flex-wrap: wrap; align-items: center; gap: 3px 12px; margin-top: 5px; font: 500 12px/1.2 var(--body); }
  .base { padding: 3px 8px; color: #e4f3f6; background: #263e45; font: 600 11px/1.2 var(--body); border-radius: 5px; }
  .base.on { background: var(--gold); color: #10191c; }
  .catname { border-radius: var(--r); margin-top: 10px; padding: 5px 8px; min-width: 0; font: 600 13px/1.25 var(--body); color: #fff6e3; background: #665b47; overflow-wrap: anywhere; }
  .catname.optional { background: #45465c; }
  .catname small { margin-left: 6px; font-size: 9px; color: #86b7ff; }

  @media (max-width: 700px) {
    nav { top: auto; bottom: 0; right: 0; width: auto; grid-template-columns: repeat(6, 1fr); gap: 0; padding-bottom: env(safe-area-inset-bottom); background: #1b1210; }
    nav button, nav .active { width: auto; border-radius: 0; padding: 7px 0 6px; font-size: 9.5px; }
    nav svg { width: 22px; }
    main { padding: 0 6px 76px; }
    .top { flex-wrap: wrap; gap: 6px 10px; height: auto; padding: 6px 0; }
    .toggle { order: 1; flex-basis: 100%; padding: 7px; }
    h1 { font-size: 18px; }
    h1 span { display: none; }
    .legend { gap: 8px; font-size: 0; }
    .legend b { margin: 0; font-size: 13px; }
    .grid { column-gap: 5px; }
    .build { padding: 6px; }
    .title { align-items: start; gap: 4px; }
    .title img { width: 24px; height: 24px; }
    .title h2 { font-size: 13px; }
    .build p { gap: 2px 7px; font-size: 11px; }
  }
</style>
