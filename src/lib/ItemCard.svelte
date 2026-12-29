<script lang="ts">
  import type { Item } from './api'
  import type { ItemDiff } from './diff'
  import { tip, tooltip } from './tip.svelte'

  let { id, item, note, diff, isBase }: { id: number; item?: Item; note: string; diff: ItemDiff; isBase: boolean } = $props()
  const badge = $derived(diff.status === 'only' ? (isBase ? '−' : '+') : diff.status === 'moved' ? '⇄' : diff.status === 'some' ? '◐' : '')
</script>

<button
  class={['card', item?.slot, `t${item?.tier}`, diff.status, { active: item?.active, removed: isBase && diff.status === 'only', lit: tip.id === id }]}
  {@attach tooltip({ id, detail: diff.detail })}
>
  <span class="art">
    {#if item}<img class={{ round: item.active }} src={item.image} alt="" crossorigin="anonymous" loading="lazy" />{/if}
    <i class="tier">{['', 'I', 'II', 'III', 'IV', 'V'][item?.tier ?? 0]}</i>
    {#if badge}<b class="badge">{badge}</b>{/if}
    {#if item?.imbue}<em>IMBUE</em>{/if}
    {#if note}<svg class="note" viewBox="0 0 16 14" role="img" aria-label="Annotated"><path d="M1 1h14v9H7l-3 3v-3H1z" /></svg>{/if}
  </span>
  <span class="name">{item?.name ?? 'Removed item'}</span>
</button>

<style>
  .card {
    position: relative;
    container-type: inline-size;
    display: grid;
    grid-template-rows: auto 1fr;
    min-width: 0;
    background: var(--tint, #8a8578);
    color: var(--ink, #17130f);
    border-radius: 4px;
    box-shadow: 0 2px 5px #0006;
    transition: transform 0.12s;
  }
  .weapon { --slot: #eb9919; }
  .vitality { --slot: #7cbb18; }
  .spirit { --slot: #cc93fd; }
  .weapon.t1 { --tint: #ecd09a; }
  .weapon.t2 { --tint: #c09f63; }
  .weapon.t3 { --tint: #9c774b; }
  .weapon.t4, .weapon.t5 { --tint: #40301d; --ink: #f8dfb4; }
  .vitality.t1 { --tint: #d6e39a; }
  .vitality.t2 { --tint: #a0b26c; }
  .vitality.t3 { --tint: #7f9455; }
  .vitality.t4, .vitality.t5 { --tint: #2b3a24; --ink: #dcf0bb; }
  .spirit.t1 { --tint: #dfd2ec; }
  .spirit.t2 { --tint: #a99fc9; }
  .spirit.t3 { --tint: #8180af; }
  .spirit.t4, .spirit.t5 { --tint: #35304f; --ink: #e6dcff; }

  .art { position: relative; display: block; aspect-ratio: 1; overflow: hidden; border-radius: 4px 4px 0 0; }
  img { width: 100%; height: 100%; display: block; }
  .tier {
    position: absolute; top: 0; right: 0; width: 38%; aspect-ratio: 1;
    padding: 1px 3px; text-align: right;
    font: 600 clamp(8px, 15cqi, 11px)/1 var(--head); color: #17130f;
    background: linear-gradient(45deg, transparent 50%, var(--slot) 50%);
  }
  em { position: absolute; bottom: 3px; left: 0; right: 0; font: italic 600 clamp(7px, 14cqi, 10px)/1 var(--head); color: #fff; text-align: center; text-shadow: 0 0 3px #000, 0 0 3px #000; }
  .note { position: absolute; right: 3px; bottom: 3px; width: min(14px, 22cqi); fill: #6fe3a5; stroke: #10251b; stroke-width: 1; }
  .name {
    display: grid; place-items: center; min-height: 2.5em; padding: 2px 0;
    font: 600 clamp(8px, 16.5cqi, 13px)/1.08 var(--head); text-align: center;
  }
  .badge {
    position: absolute; top: 0; left: 0; min-width: 17px; height: 17px; padding: 0 2px;
    font: 700 14px/17px var(--body); text-align: center; color: #10130a; background: var(--mark); border-radius: 0 0 4px 0;
  }
  .only { --mark: var(--added); outline: 3px solid var(--mark); }
  .only.removed { --mark: var(--removed); }
  /* Close to "same" on purpose: a quiet tag, no outline. */
  .moved, .some { --mark: #d9cfb6; }
  .moved .badge, .some .badge { font-size: 11px; height: 14px; line-height: 14px; opacity: 0.9; }
  /* Tier IV art is as dark as its card, so lift the card to make the round edge readable. */
  .active.t4, .active.t5 { background: color-mix(in srgb, var(--tint), #b5a894 38%); }
  /* Small round tag, so the curve of the art stays visible around it. */
  .active .badge { top: 1px; left: 1px; min-width: 0; width: 14px; height: 14px; padding: 0; font-size: 11px; line-height: 14px; border-radius: 50%; }
  .lit { transform: scale(1.08); z-index: 2; box-shadow: 0 0 0 3px #fff, 0 6px 16px #000a; }
</style>
