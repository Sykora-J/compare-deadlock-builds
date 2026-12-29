<script lang="ts">
  import type { Db } from './api'
  import { stepAbility, stepPoints, type Cell } from './diff'
  import { tip, tooltip } from './tip.svelte'

  let { rows, base, db, notes, steps = false }: {
    rows: (Cell | undefined)[][]; base: number; db: Db; notes?: Set<number>[]; steps?: boolean // rows are ability steps
  } = $props()
</script>

{#each rows as row}
  {#each row as cell, b}
    {#if cell}
      {const id = $derived(steps ? stepAbility(cell.id) : cell.id)}
      {const item = $derived(db.items.get(id))}
      <button
        class={['row', item?.slot, cell.status, { removed: b === base && cell.status === 'only', lit: tip.id === id }]}
        style:grid-column={b + 1}
        {@attach tooltip({ id })}
      >
        <span class="pos">{cell.pos}</span>
        {#if item}<img class={{ round: item.active }} src={item.image} alt="" crossorigin="anonymous" loading="lazy" />{/if}
        <span class="name">{item?.name ?? 'Removed item'}{#if steps}<small>{stepPoints(cell.id) || 'Unlock'}{stepPoints(cell.id) ? ' pt' : ''}</small>{/if}{#if notes?.[b].has(cell.id)}<i title="Annotated">💬</i>{/if}</span>
        <span class="cost">{steps ? '' : item?.cost.toLocaleString('en-US')}</span>
        <b>{#if cell.status === 'only'}{b === base ? '−' : '+'}{:else if cell.status === 'moved'}{cell.shift < 0 ? '↑' + -cell.shift : cell.shift > 0 ? '↓' + cell.shift : '⇄'}{:else if cell.status === 'some'}◐{/if}</b>
      </button>
    {:else}
      <span class="gap" style:grid-column={b + 1}></span>
    {/if}
  {/each}
{/each}

<style>
  .row, .gap { height: 40px; border-radius: 3px; }
  small { margin-left: 8px; padding: 1px 6px; font-size: 11px; background: #0005; border-radius: 8px; }
  .gap { background: repeating-linear-gradient(-45deg, #0000 0 6px, #ffffff0a 6px 12px); }
  .row {
    display: grid; grid-template-columns: 20px 34px minmax(0, 1fr) auto 26px; align-items: center; gap: 6px;
    width: 100%; padding: 0 4px 0 0; text-align: left; color: #fff3df;
    background: linear-gradient(90deg, var(--c, #666), color-mix(in srgb, var(--c, #666) 45%, #6d6357) 85%);
    border-left: 4px solid transparent;
  }
  .weapon { --c: #9b6326; }
  .vitality { --c: #5b7a2a; }
  .spirit { --c: #74489a; }
  .only { border-left-color: var(--added); box-shadow: inset 0 0 0 2px var(--added); }
  .only b { color: var(--added); }
  .only.removed { border-left-color: var(--removed); box-shadow: inset 0 0 0 2px var(--removed); }
  .only.removed b { color: #ff9d8f; }
  .same { opacity: 0.82; }
  .moved, .some { opacity: 0.9; border-left-color: #d9cfb6; }
  .lit { opacity: 1; box-shadow: inset 0 0 0 2px #fff; }
  .pos { font: 500 11px/1 var(--body); text-align: right; opacity: 0.7; }
  img { width: 34px; height: 34px; border-radius: 2px; object-fit: contain; }
  .name { font: 600 14px/1.1 var(--body); overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
  .name i { font-size: 10px; font-style: normal; margin-left: 4px; }
  .cost { font: 600 12px/1 var(--body); color: #9ff0c8; }
  b { font: 700 14px/1 var(--body); text-align: right; white-space: nowrap; }
  @container (max-width: 520px) {
    .cost { display: none; }
    .row { grid-template-columns: 14px 28px minmax(0, 1fr) auto; gap: 4px; }
    img { width: 28px; height: 28px; }
    .name { font-size: 12px; }
  }
</style>
