<script lang="ts">
  import type { Build, Db } from './api'
  import { tooltip } from './tip.svelte'

  let { builds, db }: { builds: Build[]; db: Db } = $props()

  // One row per annotated item, so every author's note on the same item sits side by side.
  const notesOf = (b: Build, id: number) =>
    b.categories.flatMap((c) => c.mods.filter((m) => m.id === id && m.note).map((m) => ({ cat: c.name, note: m.note })))
  const ids = $derived([...new Set(builds.flatMap((b) => b.categories.flatMap((c) => c.mods.filter((m) => m.note).map((m) => m.id))))])
  const has = (b: Build, id: number) => b.categories.some((c) => c.mods.some((m) => m.id === id))
</script>

{#each builds as b, i}
  <div class="cell intro" style:grid-column={i + 1}>
    <h3>Description</h3>
    <p>{b.description || 'No description.'}</p>
    {#each b.categories.filter((c) => c.description) as c}
      <h3>{c.name}</h3>
      <p>{c.description}</p>
    {/each}
  </div>
{/each}

{#each ids as id}
  {const item = $derived(db.items.get(id))}
  <button class="item {item?.slot}" {@attach tooltip({ id })}>
    {#if item}<img class={{ round: item.active }} src={item.image} alt="" crossorigin="anonymous" loading="lazy" />{/if}
    {item?.name ?? 'Removed item'}
  </button>
  {#each builds as b, i}
    {const notes = $derived(notesOf(b, id))}
    <div class={["cell", { none: !notes.length }]} style:grid-column={i + 1}>
      {#each notes as n}<p>{n.note} {#if notes.length > 1}<small>{n.cat}</small>{/if}</p>
      {:else}<p>{has(b, id) ? 'No annotation' : 'Not in this build'}</p>{/each}
    </div>
  {/each}
{/each}

<style>
  .item {
    grid-column: 1 / -1; display: flex; align-items: center; gap: 8px; margin-top: 8px; padding-right: 8px;
    color: #fff3df; font: 600 15px/1 var(--head); text-align: left; background: linear-gradient(90deg, var(--c, #666), #0000);
  }
  .weapon { --c: #9b6326; }
  .vitality { --c: #5b7a2a; }
  .spirit { --c: #74489a; }
  .item { border-radius: var(--r); overflow: hidden; }
  img { width: 32px; height: 32px; }
  .cell { border-radius: var(--r); min-width: 0; padding: 8px 10px; background: #345894; color: #e8f0ff; font: 500 14px/1.4 var(--body); overflow-wrap: anywhere; }
  .cell p { white-space: pre-line; }
  .cell p + p { margin-top: 6px; }
  .none { background: #ffffff0d; color: #a59a8b; }
  .intro { background: #665b47; color: #e9dfca; }
  h3 { font: 600 14px/1.3 var(--body); color: #fff; }
  .intro p { margin-bottom: 8px; }
  small { color: #a9c8ff; }
</style>
