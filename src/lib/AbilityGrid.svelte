<script lang="ts">
  import type { Build, Db } from './api'
  import { stepAbility, stepPoints, type Cell } from './diff'
  import { tip, tooltip } from './tip.svelte'

  let { builds, base, rows, db }: { builds: Build[]; base: number; rows: (Cell | undefined)[][]; db: Db } = $props()

  function detail(cell: Cell, b: number) {
    const what = stepPoints(cell.id) ? `${stepPoints(cell.id)}-point upgrade` : 'Unlock'
    const how = cell.shift ? `, ${Math.abs(cell.shift)} ${cell.shift < 0 ? 'earlier' : 'later'} than base` : cell.status === 'only' ? (b === base ? ', only in base' : ', not in base') : ''
    return `Step ${cell.pos}: ${what}${how}`
  }
</script>

{#each builds as build, b (build.id)}
  {const abilities = $derived(db.heroes.get(build.heroId)?.abilities ?? [])}
  {const cells = $derived(rows.flatMap((r) => r[b] ?? []))}
  <section style:grid-column={b + 1} class={{ isbase: b === base }} aria-label="Ability order of {build.name}">
    <h3>Ability order</h3>
    {#if cells.length}
      <div class="steps" style:--steps={Math.max(16, cells.length)}>
        {#each abilities as id, a}
          <button class={['ability', { lit: tip.id === id }]} style:--a={a + 1} aria-label={db.items.get(id)?.name} {@attach tooltip({ id })}>
            <img src={db.items.get(id)?.image} alt="" crossorigin="anonymous" />
          </button>
          <span class="track" style:--a={a + 1}></span>
        {/each}
        {#each cells as cell}
          <button
            class={['step', cell.status, { unlock: !stepPoints(cell.id), removed: b === base && cell.status === 'only' }]}
            style:--a={abilities.indexOf(stepAbility(cell.id)) + 1}
            style:--s={cell.pos + 1}
            aria-label="{db.items.get(stepAbility(cell.id))?.name}, {detail(cell, b)}"
            {@attach tooltip({ id: stepAbility(cell.id), detail: detail(cell, b) })}
          >
            {#if stepPoints(cell.id)}{stepPoints(cell.id)}{:else}<svg viewBox="0 0 12 14" aria-hidden="true"><path d="M2 6V4a4 4 0 018 0h-2a2 2 0 00-4 0v2h7v8H1V6z" /></svg>{/if}
          </button>
        {/each}
      </div>
    {:else}<p>This build has no ability order.</p>{/if}
  </section>
{/each}

<style>
  section { container-type: inline-size; min-width: 0; margin-top: 8px; padding: 8px; background: var(--paper); border-radius: var(--r); }
  .isbase { outline: 2px solid var(--gold); }
  h3 { margin-bottom: 8px; font: 600 14px/1.25 var(--body); color: #fff6e3; }
  p { font: 500 13px/1.4 var(--body); color: #e2d8c4; }
  /* One line per ability, steps left to right. Narrow columns turn it sideways: steps run down. */
  .steps { display: grid; grid-template-columns: 40px repeat(var(--steps), minmax(0, 1fr)); grid-auto-rows: 40px; gap: 5px 3px; }
  .ability { grid-area: var(--a) / 1; background: #1d1620; border-radius: 50%; }
  .ability img { display: block; width: 100%; height: 100%; padding: 5px; object-fit: contain; }
  .track { grid-area: var(--a) / 2 / auto / -1; background: #0003; border-radius: 4px; }
  .step { grid-area: var(--a) / var(--s); display: grid; place-items: center; margin: 4px 0; color: #fff; background: #74489a; border-radius: 4px; font: 600 15px/1 var(--head); }
  .unlock { background: #2f7f90; }
  svg { width: 13px; fill: currentColor; }
  .moved, .some { box-shadow: inset 0 0 0 2px #d9cfb6; }
  .only { box-shadow: inset 0 0 0 3px var(--added); }
  .only.removed { box-shadow: inset 0 0 0 3px var(--removed); }
  .lit, .step:hover { filter: brightness(1.25); }
  @container (max-width: 380px) {
    .steps { grid-template-columns: repeat(4, minmax(0, 1fr)); grid-template-rows: auto; grid-auto-rows: 24px; gap: 3px 5px; }
    .ability { grid-area: 1 / var(--a); justify-self: center; width: 36px; height: 36px; }
    .track { grid-area: 2 / var(--a) / span var(--steps) / auto; }
    .step { grid-area: var(--s) / var(--a); margin: 0 3px; font-size: 13px; }
  }
</style>
