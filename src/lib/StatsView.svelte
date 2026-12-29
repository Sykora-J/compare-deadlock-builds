<script lang="ts">
  import type { Build, Db } from './api'
  import { buildStats } from './diff'

  let { builds, base, db }: { builds: Build[]; base: number; db: Db } = $props()

  const stats = $derived(builds.map((b) => buildStats(b, db.items)))
  const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0)
  const lines = $derived<{ label: string; values: number[]; text?: string[] }[]>([
    { label: 'Items', values: stats.map((s) => s.unique) },
    {
      label: 'Shared with base',
      values: stats.map((s) => s.ids.filter((id) => stats[base].ids.includes(id)).length),
      text: stats.map((s, i) => (i === base ? 'base' : `${pct(s.ids.filter((id) => stats[base].ids.includes(id)).length, s.unique)}%`)),
    },
    { label: 'Annotated items', values: stats.map((s) => s.annotated), text: stats.map((s) => `of ${s.items} (${pct(s.annotated, s.items)}%)`) },
    { label: 'Words in annotations', values: stats.map((s) => s.words) },
    { label: 'Categories', values: stats.map((s) => s.categories), text: stats.map((s) => `${s.optional} optional`) },
    { label: 'Quick Buy items', values: stats.map((s) => s.quickBuy) },
    { label: 'Core item cost', values: stats.map((s) => s.coreCost), text: stats.map(() => 'souls') },
    { label: 'Weapon items', values: stats.map((s) => s.slots[0]) },
    { label: 'Vitality items', values: stats.map((s) => s.slots[1]) },
    { label: 'Spirit items', values: stats.map((s) => s.slots[2]) },
    ...['I', 'II', 'III', 'IV'].map((t, i) => ({ label: `Tier ${t}`, values: stats.map((s) => s.tiers[i]) })),
    { label: 'Active items', values: stats.map((s) => s.actives) },
    { label: 'Imbue items', values: stats.map((s) => s.imbues) },
  ])
  const color = (label: string) => ({ Weapon: '#eb9919', Vitality: '#7cbb18', Spirit: '#b97cf0' })[label.split(' ')[0]] ?? '#5da9b9'
</script>

{#each lines as { label, values, text }}
  <h3>{label}</h3>
  {#each values as v, i}
    <div class="cell" style:grid-column={i + 1}>
      <p><b>{v.toLocaleString('en-US')}</b> {text?.[i] ?? ''}</p>
      <div class="bar" style:width="{(v / Math.max(1, ...values)) * 100}%" style:background={color(label)}></div>
    </div>
  {/each}
{/each}

<style>
  h3 { grid-column: 1 / -1; margin-top: 6px; font: 600 13px/1.3 var(--body); color: #cfc3ae; }
  .cell { border-radius: var(--r); min-width: 0; padding: 6px 10px 8px; background: #ffffff0f; }
  p { font: 500 13px/1.3 var(--body); color: #b9ad99; }
  b { font: 600 20px/1.1 var(--head); color: #fff3df; }
  .bar { height: 5px; border-radius: 3px; margin-top: 4px; }
</style>
