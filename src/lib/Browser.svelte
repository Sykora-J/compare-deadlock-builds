<script lang="ts">
  import { searchBuilds, type Build, type Db } from './api'
  import { buildStats } from './diff'

  let { db, open, heroId, added, onadd, onclose }: {
    db: Db; open: boolean; heroId?: number; added: number[]; onadd: (id: number) => Promise<string>; onclose: () => void
  } = $props()

  let dialog: HTMLDialogElement
  let text = $state('')
  let hero = $state<number>()
  let results = $state.raw<Build[]>()
  let error = $state('')
  let busy = $state(false)
  let latest = 0

  const id = $derived(+(text.match(/^\D*(\d{3,})\D*$/)?.[1] ?? 0))

  /** Adds a build and shows the problem here if it cannot be loaded. */
  async function add(id: number) {
    error = await onadd(id)
  }

  $effect(() => {
    if (!open) return dialog.close()
    if (!dialog.open) dialog.showModal()
    hero ??= heroId
  })

  // One request per settled query: waits for typing to stop and skips ids, which open directly.
  $effect(() => {
    const [name, h] = [text.trim(), hero]
    if (!open || id || (name.length < 3 && !h)) return
    const run = ++latest
    const timer = setTimeout(async () => {
      busy = true
      error = ''
      try {
        const found = await searchBuilds(name, h)
        if (run === latest) results = found
      } catch (e) {
        if (run === latest) error = (e as Error).message
      }
      if (run === latest) busy = false
    }, 450)
    return () => clearTimeout(timer)
  })
</script>

<dialog bind:this={dialog} {onclose} onclick={(e) => e.target === dialog && onclose()}>
  <form onsubmit={(e) => { e.preventDefault(); if (id) add(id) }}>
    <header>
      <h2>Build Browser</h2>
      <button type="button" class="x" aria-label="Close" onclick={onclose}>✕</button>
    </header>
    <div class="controls">
      <!-- svelte-ignore a11y_autofocus -->
      <input bind:value={text} oninput={() => (error = '')} placeholder="Build ID or name" aria-label="Build ID or name" autofocus />
      <select bind:value={hero} aria-label="Hero">
        <option value={undefined}>All heroes</option>
        {#each db.heroes.values() as h}<option value={h.id}>{h.name}</option>{/each}
      </select>
    </div>
    {#if id}<button class="open pill">Open build {id}</button>{/if}
  </form>
  <div class={["results", { busy }]}>
    {#if error}<p role="alert">{error}</p>
    {:else if results && !id}
      {#each results as b (b.id)}
        {const s = $derived(buildStats(b, db.items))}
        {const isAdded = $derived(added.includes(b.id))}
        <button class="result" disabled={isAdded} onclick={() => add(b.id)}>
          <img src={db.heroes.get(b.heroId)?.icon} alt={db.heroes.get(b.heroId)?.name} crossorigin="anonymous" loading="lazy" />
          <span><b>{b.name}</b><small>{s.unique} items · {s.annotated} annotated · v{b.version} · {new Date(b.updated).toLocaleDateString()} · #{b.id}</small></span>
          <i>{isAdded ? '✓' : '+'}</i>
        </button>
      {:else}<p>No builds found.</p>{/each}
    {:else if !id}<p>{busy ? 'Searching…' : 'Paste a build ID, type a name, or pick a hero.'}</p>{/if}
  </div>
</dialog>

<style>
  dialog { width: min(680px, 100vw - 16px); height: min(760px, 100dvh - 16px); margin: auto; padding: 0; border: 0; border-radius: 7px; background: var(--paper); color: #fff3df; }
  dialog[open] { display: grid; grid-template-rows: auto 1fr; }
  dialog::backdrop { background: #000a; }
  header { display: flex; justify-content: space-between; align-items: center; padding: 10px 16px; background: var(--cyan); color: #10191c; }
  h2 { font: 600 22px/1.2 var(--head); }
  .x { padding: 8px; font-size: 18px; }
  .controls { display: flex; gap: 8px; padding: 12px; }
  input, select { min-width: 0; padding: 10px 12px; font: 600 16px/1.2 var(--body); color: #fff3df; background: #3b3226; border: 2px solid #5f543f; border-radius: var(--r); }
  input { flex: 1; }
  select { width: 38%; }
  .open { margin: 0 12px 12px; }
  .results { overflow: auto; padding: 0 12px 12px; overscroll-behavior: contain; }
  .busy { opacity: 0.6; }
  .results p { padding: 24px; text-align: center; font: 500 15px/1.4 var(--body); color: #e2d8c4; }
  .result { display: grid; grid-template-columns: 44px 1fr 28px; align-items: center; gap: 10px; width: 100%; margin-bottom: 6px; padding: 6px 8px; text-align: left; background: #554a39; border-radius: var(--r); }
  .result:hover:enabled { background: #6b5e48; }
  .result:disabled { opacity: 0.6; }
  .result img { width: 44px; height: 44px; object-fit: contain; }
  .result b { display: block; font: 600 15px/1.25 var(--body); overflow-wrap: anywhere; }
  .result small { font: 500 12px/1.3 var(--body); color: #cbbfa8; }
  .result i { font: 700 20px/1 var(--body); color: #9ff0c8; text-align: center; }
</style>
