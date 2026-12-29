<script lang="ts">
  import type { Build, Db } from './api'
  import { itemDiff, type Row } from './diff'
  import ItemCard from './ItemCard.svelte'

  let { builds, base, rows, db, columns, flat }: { builds: Build[]; base: number; rows: Row[]; db: Db; columns: number; flat: boolean } = $props()

  /** Packs categories side by side like the in-game panel. Every build shares the packing, so rows line up. */
  const lines = $derived.by(() => {
    type Slot = { row: Row; count: number; span: number }
    const out: Slot[][] = []
    let free = 0
    for (const row of rows) {
      const count = Math.max(...row.cats.map((c) => c?.mods.length ?? 0))
      const span = count && !flat ? Math.min(columns, Math.max(3, Math.ceil(count / (count > 16 ? 3 : count > 4 ? 2 : 1)))) : columns
      if (span > free) {
        out.push([])
        free = columns
      }
      out.at(-1)!.push({ row, count, span })
      free -= span
    }
    // Spare columns go to whichever category in the line is most cramped.
    for (const line of out)
      for (let n = columns - line.reduce((sum, s) => sum + s.span, 0); n > 0; n--)
        line.reduce((x, y) => (y.count / y.span > x.count / x.span ? y : x)).span++
    return out
  })
  const slots = $derived(
    lines.flatMap((line, i) => line.map((s, k) => ({ ...s, line: i, start: 1 + line.slice(0, k).reduce((n, x) => n + x.span, 0) }))),
  )
</script>

{#each builds as build, b (build.id)}
  <section
    class={['panel', { isbase: b === base }]}
    aria-label={build.name}
    style:grid-column={b + 1}
    style:grid-row="2 / span {lines.length * 2}"
    style:grid-template-columns="repeat({columns}, minmax(0, 1fr))"
  >
    {#each slots as { row, line, start, span } (row)}
      {const cat = $derived(row.cats[b])}
      <div
        class={['cat', { optional: cat?.optional, missing: !cat }]}
        style:grid-row="{line * 2 + 1} / span 2"
        style:grid-column="{start} / span {span}"
      >
        {#if cat}
          <header title={cat.description}>
            <h3>{cat.name}{#if cat.optional}<small>OPTIONAL</small>{/if}</h3>
            {#if cat.description && cat.mods.length}<p>{cat.description}</p>{/if}
          </header>
          {#if cat.mods.length}
            <div class="cards" style:grid-template-columns="repeat({span}, minmax(0, 1fr))">
              {#each cat.mods as mod}
                <ItemCard
                  id={mod.id}
                  item={db.items.get(mod.id)}
                  note={mod.note}
                  isBase={b === base}
                  diff={itemDiff(builds, rows, row, b, base, mod.id)}
                />
              {/each}
            </div>
          {:else}
            <p class="text">{cat.description}</p>
          {/if}
        {/if}
      </div>
    {/each}
  </section>
{/each}

<style>
  .panel {
    display: grid;
    grid-template-rows: subgrid;
    gap: 8px;
    padding: 8px;
    background: var(--paper);
    min-width: 0;
    border-radius: 0 0 var(--r) var(--r);
  }
  .isbase { outline: 2px solid var(--gold); }
  .cat {
    display: grid;
    grid-template-rows: subgrid;
    gap: 0;
    min-width: 0;
    background: #8f8264;
    border: 2px solid #5f543f;
    border-radius: var(--r);
  }
  .optional { background: #5c5e78; border-color: #41425a; }
  .missing { background: repeating-linear-gradient(-45deg, #0000 0 8px, #0002 8px 16px); border: 2px dashed #0003; }
  header { padding: 5px 8px; border-radius: 3px 3px 0 0; background: #665b47; min-width: 0; }
  .optional header { background: #45465c; }
  h3 { font: 600 14px/1.25 var(--body); color: #fff6e3; overflow-wrap: anywhere; }
  small { margin-left: 6px; padding: 1px 4px; font: 600 9px/1 var(--body); color: #86b7ff; background: #3a3b4c; border-radius: 5px; vertical-align: 1px; }
  p { font: 500 12px/1.3 var(--body); color: #d3c8b2; overflow-wrap: anywhere; white-space: pre-line; }
  header p { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden; }
  .text { padding: 8px; max-height: 260px; overflow: auto; color: #f1e8d5; }
  .cards { display: grid; gap: 7px; padding: 8px; align-content: start; container-type: inline-size; }
</style>
