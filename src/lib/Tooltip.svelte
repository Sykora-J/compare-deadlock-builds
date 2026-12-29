<script lang="ts">
  import type { Build, Db } from './api'
  import { closeTip, tip } from './tip.svelte'

  let { builds, db }: { builds: Build[]; db: Db } = $props()

  const item = $derived(tip.id === undefined ? undefined : db.items.get(tip.id))
  const notes = $derived(
    builds.flatMap((b) => b.categories.flatMap((c) => c.mods.filter((m) => m.id === tip.id && m.note).map((m) => ({ build: b.name, note: m.note })))),
  )
  const upgrades = $derived(item?.components.flatMap((id) => db.items.get(id) ?? []) ?? [])

  let node = $state<HTMLElement>()
  const closeOutside = (e: Event) => node?.contains(e.target as Node) || closeTip()

  let width = $state(0)
  let height = $state(0)
  // Beside the item on desktop, flipped to whichever side has room. Phones pin it to the bottom in CSS.
  const x = $derived.by(() => {
    if (!tip.rect) return 0
    const right = tip.rect.right + 10
    return right + width < innerWidth ? right : Math.max(8, tip.rect.left - width - 10)
  })
  const y = $derived(Math.max(8, Math.min((tip.rect?.top ?? 0) - 40, innerHeight - height - 8)))
</script>

<svelte:window
  onscrollcapture={closeOutside}
  onclickcapture={closeOutside}
  onkeydown={(e) => e.key === 'Escape' && closeTip()} />

{#key item}{#if item}
  <div class={["tip", item.slot, { pinned: tip.pinned }]} bind:this={node} role="tooltip" bind:offsetWidth={width} bind:offsetHeight={height} style="left:{x}px;top:{y}px">
    <header>
      <h2>{item.name}</h2>
      {#if item.cost}<span class="cost">{item.cost.toLocaleString('en-US')} souls</span>{/if}
    </header>
    <div class="body">
      {#if tip.detail}<p class="detail">{tip.detail}</p>{/if}
      {#each item.sections as s}
        {#if s.type && s.type !== 'innate' && (s.text || s.props.length)}<h4>{s.type}</h4>{/if}
        {#if s.text}
          <p>{#each s.text.split('**') as part, i}{#if i % 2}<b>{part}</b>{:else}{part}{/if}{/each}</p>
        {/if}
        {#if s.props.length}
          <ul>{#each s.props as p}<li class={{ key: p.key }}><b>{p.value}</b> {p.label}</li>{/each}</ul>
        {/if}
      {/each}
      {#if upgrades.length}
        <h4>Upgrades from</h4>
        {#each upgrades as u}<p class="from"><img class={{ round: u.active }} src={u.image} alt="" crossorigin="anonymous" />{u.name}</p>{/each}
      {/if}
    </div>
    {#each notes as n}
      <p class="note"><small>{n.build}</small>{n.note}</p>
    {/each}
  </div>
{/if}{/key}

<style>
  .tip { position: fixed; z-index: 20; width: 320px; max-height: calc(100dvh - 16px); overflow: hidden; pointer-events: none; color: #e9e2f3; filter: drop-shadow(0 8px 20px #000b); }
  .pinned { overflow: auto; overscroll-behavior: contain; pointer-events: auto; }
  .weapon { --a: #6b3f12; --b: #6d5337; }
  .vitality { --a: #2f4a17; --b: #4d5f38; }
  .spirit { --a: #33265f; --b: #55497a; }
  header { padding: 10px 14px; border-radius: var(--r) 0 0 0; background: var(--a); clip-path: polygon(0 0, 97% 0, 100% 30%, 98% 60%, 100% 100%, 0 100%); }
  h2 { font: 600 22px/1.1 var(--head); color: #fff3df; }
  .cost { font: 600 14px/1.4 var(--body); color: #8ff0c4; }
  .body { padding: 10px 14px; border-radius: 0 0 var(--r) var(--r); background: var(--b); font: 500 13px/1.4 var(--body); }
  h4 { margin: 8px 0 4px; padding: 3px 8px; font: italic 600 12px/1.3 var(--body); text-transform: capitalize; background: #0004; border-radius: 5px; }
  .body p { white-space: pre-line; }
  .detail { margin-bottom: 8px; padding: 4px 8px; background: #0005; color: #ffe9b8; border-radius: 5px; white-space: pre-line; }
  ul { list-style: none; margin: 4px 0; padding: 0; }
  li { color: #cfc6dd; }
  li b, .body p b { color: #fff; }
  .key { font-size: 14px; color: #fff; }
  .from { display: flex; align-items: center; gap: 6px; }
  .from img { width: 24px; }
  .note { margin-top: 6px; padding: 7px 12px; background: #345894; color: #e4eeff; font: 600 13px/1.35 var(--body); border-radius: var(--r); white-space: pre-line; }
  .note small { display: block; font-size: 10px; color: #a9c8ff; }
  @media (max-width: 700px) {
    .tip { left: 8px !important; right: 8px; top: auto !important; bottom: calc(66px + env(safe-area-inset-bottom)); width: auto; max-height: 60dvh; }
  }
</style>
