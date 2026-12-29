import type { Build, Category, Hero, Item, Slot } from './api'

type Items = Map<number, Item>

// ---------------------------------------------------------------- categories

export interface Row {
  /** One entry per build, in build order. Undefined when the build has no such category. */
  cats: (Category | undefined)[]
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1)
const SLOTS: Slot[] = ['weapon', 'vitality', 'spirit']

function profile(cat: Category, items: Items) {
  const known = cat.mods.flatMap((m) => items.get(m.id) ?? [])
  return {
    ids: new Set(cat.mods.map((m) => m.id)),
    tier: mean(known.map((i) => i.tier)),
    slots: SLOTS.map((s) => known.filter((i) => i.slot === s).length / (known.length || 1)),
    name: cat.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(),
  }
}

/**
 * Authors name categories freely and in any language, so names barely count.
 * What a category is *for* shows in its items: which ones, how expensive, which slots.
 */
export function similarity(a: Category, b: Category, items: Items) {
  const p = profile(a, items)
  const q = profile(b, items)
  const sameName = p.name !== '' && p.name === q.name
  if (!p.ids.size || !q.ids.size) return p.ids.size === q.ids.size && sameName ? 2 : 0
  const shared = [...p.ids].filter((id) => q.ids.has(id)).length
  const overlap = shared / Math.sqrt(p.ids.size * q.ids.size)
  const tier = Math.max(0, 1 - Math.abs(p.tier - q.tier) / 1.5)
  const slots = 1 - p.slots.reduce((sum, s, i) => sum + Math.abs(s - q.slots[i]), 0) / 2
  return 3 * overlap + tier + 0.7 * slots + (sameName ? 0.7 : 0) - (a.optional === b.optional ? 0 : 0.9)
}

const MIN_SIMILARITY = 1.7
const MIN_STAGE_SIMILARITY = 1.6

/** How far through the core purchases each category sits, 0 to 1. */
function progress(core: Category[]) {
  const total = core.reduce((n, c) => n + c.mods.length, 0) || 1
  let done = 0
  return core.map((c) => (done += c.mods.length) / total - c.mods.length / total / 2)
}

/**
 * Core categories are purchase stages (lane, mid, late), so they pair up in order: the best
 * order-preserving pairing wins, even between stages that share few items.
 */
function matchStages(ref: Category[], other: Category[], items: Items): [number, number][] {
  const p = progress(ref)
  const q = progress(other)
  const best = Array.from({ length: ref.length + 1 }, () =>
    Array.from({ length: other.length + 1 }, () => ({ score: 0, pairs: [] as [number, number][] })),
  )
  for (let i = 1; i <= ref.length; i++)
    for (let j = 1; j <= other.length; j++) {
      const skip = best[i - 1][j].score >= best[i][j - 1].score ? best[i - 1][j] : best[i][j - 1]
      const gain = similarity(ref[i - 1], other[j - 1], items) + 1 - 2 * Math.abs(p[i - 1] - q[j - 1]) - MIN_STAGE_SIMILARITY
      const prev = best[i - 1][j - 1]
      best[i][j] = prev.score + gain > skip.score ? { score: prev.score + gain, pairs: [...prev.pairs, [i - 1, j - 1]] } : skip
    }
  return best[ref.length][other.length].pairs
}

/** Lines up the categories of every build. The base build defines the rows, extra ones slot in between. */
export function matchCategories(builds: Build[], base: number, items: Items): Row[] {
  const rows: Row[] = builds[base].categories.map((c) => ({ cats: builds.map((_, i) => (i === base ? c : undefined)) }))
  const refOf = (row: Row) => row.cats[base] ?? row.cats.find(Boolean)!
  const isStage = (c: Category) => !c.optional && c.mods.length > 0

  builds.forEach((build, b) => {
    if (b === base) return
    const placed = new Map<Category, Row>()
    const place = (row: Row, cat: Category) => {
      if (row.cats[b] || placed.has(cat)) return
      row.cats[b] = cat
      placed.set(cat, row)
    }

    const stageRows = rows.filter((r) => isStage(refOf(r)))
    const stages = build.categories.filter(isStage)
    for (const [i, j] of matchStages(stageRows.map(refOf), stages, items)) place(stageRows[i], stages[j])

    rows
      .flatMap((row) => build.categories.map((cat) => ({ row, cat, score: similarity(refOf(row), cat, items) })))
      .filter((p) => p.score >= MIN_SIMILARITY)
      .sort((x, y) => y.score - x.score)
      .forEach(({ row, cat }) => place(row, cat))

    let after = -1
    for (const cat of build.categories) {
      const row = placed.get(cat)
      if (row) {
        after = rows.indexOf(row)
        continue
      }
      // Leftovers of the same kind at the same point of the build share a row instead of leaving two gaps.
      const next = rows[++after]
      const fits = next && !next.cats[b] && refOf(next).optional === cat.optional
      if (fits && !refOf(next).mods.length === !cat.mods.length) next.cats[b] = cat
      else rows.splice(after, 0, { cats: builds.map((_, i) => (i === b ? cat : undefined)) })
    }
  })
  return rows
}

// --------------------------------------------------------------------- items

/**
 * same: matching category · moved: other category or position · only: not in the base, or in no build but the base
 * some: on the base with 3+ builds, missing from some of the others
 */
export type Status = 'same' | 'moved' | 'some' | 'only'

export interface ItemDiff {
  status: Status
  /** Human-readable detail, e.g. where the item went. */
  detail: string
}

const has = (cat: Category | undefined, id: number) => !!cat?.mods.some((m) => m.id === id)
const label = (cat: Category) => cat.name || 'unnamed category'

export function itemDiff(builds: Build[], rows: Row[], row: Row, b: number, base: number, id: number): ItemDiff {
  const others = b === base ? [...builds.keys()].filter((i) => i !== base) : [base]
  const lines: string[] = []
  let missing = 0
  for (const o of others) {
    if (has(row.cats[o], id)) continue
    const elsewhere = rows.find((r) => has(r.cats[o], id))
    if (elsewhere) {
      lines.push(`In “${label(elsewhere.cats[o]!)}” in ${builds[o].name}`)
    } else {
      missing++
      lines.push(`Not in ${builds[o].name}`)
    }
  }
  const status = !lines.length ? 'same' : !missing ? 'moved' : missing < others.length ? 'some' : 'only'
  return { status, detail: lines.join('\n') }
}

// ----------------------------------------------------------- ordered sequences

/** Indices of the longest strictly increasing subsequence. */
function longestIncreasing(xs: number[]): Set<number> {
  const tails: number[] = []
  const prev: number[] = []
  xs.forEach((x, i) => {
    let k = tails.findIndex((t) => xs[t] >= x)
    if (k < 0) k = tails.length
    prev[i] = tails[k - 1] ?? -1
    tails[k] = i
  })
  const keep = new Set<number>()
  for (let i = tails.at(-1) ?? -1; i >= 0; i = prev[i]) keep.add(i)
  return keep
}

export interface Cell {
  id: number
  pos: number
  status: Status
  /** Positions moved relative to the base (negative = earlier). Only set when status is 'moved'. */
  shift: number
}

/**
 * Aligns ordered lists of unique ids against a base, like a git split diff: the longest common
 * order stays put, so an insertion never marks everything after it as moved.
 * Returns rows of cells, one per list.
 */
export function alignSequences(lists: number[][], base: number): (Cell | undefined)[][] {
  const ref = lists[base]
  // extra[k] = rows inserted before base position k
  const extra: (Cell | undefined)[][][] = Array.from({ length: ref.length + 1 }, () => [])
  const missing = ref.map(() => 0)
  const moved = ref.map(() => false)
  const main: (Cell | undefined)[][] = ref.map(() => lists.map(() => undefined))

  lists.forEach((list, b) => {
    if (b === base) return
    const common = list.map((id) => ref.indexOf(id)).flatMap((r, i) => (r < 0 ? [] : [{ r, i }]))
    const keep = longestIncreasing(common.map((c) => c.r))
    const anchor = new Map(common.filter((_, k) => keep.has(k)).map((c) => [c.i, c.r]))

    let next = 0 // first base row still free for this list
    let pending: Cell[] = []
    const flush = (until: number) => {
      // Inserted items sit beside the base items they replace, the overflow gets rows of its own.
      for (; next < until && pending.length; next++) main[next][b] = pending.shift()
      pending.forEach((cell, k) => {
        extra[until][k] ??= lists.map(() => undefined)
        extra[until][k][b] = cell
      })
      pending = []
    }
    list.forEach((id, i) => {
      const r = ref.indexOf(id)
      if (anchor.has(i)) {
        flush(r)
        main[r][b] = { id, pos: i + 1, status: 'same', shift: 0 }
        next = r + 1
      } else pending.push({ id, pos: i + 1, status: r < 0 ? 'only' : 'moved', shift: r < 0 ? 0 : i - r })
    })
    flush(ref.length)

    ref.forEach((id, r) => {
      const i = list.indexOf(id)
      if (i < 0) missing[r]++
      else if (!anchor.has(i)) moved[r] = true
    })
  })

  ref.forEach((id, r) => {
    const status = !missing[r] ? (moved[r] ? 'moved' : 'same') : missing[r] < lists.length - 1 ? 'some' : 'only'
    main[r][base] = { id, pos: r + 1, status, shift: 0 }
  })
  return [...ref.flatMap((_, r) => [...extra[r], main[r]]), ...extra[ref.length]]
}

/** The game's Quick Buy queue: core categories in order, with missing components bought first. */
export function quickBuy(build: Build, items: Items): number[] {
  const queue = new Set<number>()
  const add = (id: number) => {
    if (queue.has(id)) return
    items.get(id)?.components.forEach(add)
    queue.add(id)
  }
  for (const c of build.categories) if (!c.optional) c.mods.forEach((m) => add(m.id))
  return [...queue]
}

/** Ability order steps are ids too: ability id * 10 + points spent (0 = unlock). */
export const stepAbility = (step: number) => Math.floor(step / 10)
export const stepPoints = (step: number) => step % 10

/**
 * The first unlock and first 1/2/5-point upgrade of each of the hero's abilities.
 * Stored orders often continue with leftovers of older versions or other heroes, which the game ignores.
 */
export const abilitySteps = (build: Build, hero?: Hero) => [
  ...new Set(build.abilityOrder.filter((s) => hero?.abilities.includes(s.id)).map((s) => s.id * 10 + s.points)),
]

/** Every core item in order, then every optional item in order, with the author's sections dropped. */
export function withoutSections(build: Build): Build {
  const merge = (name: string, optional: boolean): Category => {
    const mods = new Map<number, { id: number; note: string }>()
    for (const m of build.categories.filter((c) => c.optional === optional).flatMap((c) => c.mods))
      if (!mods.get(m.id)?.note) mods.set(m.id, m)
    return { name, optional, description: '', mods: [...mods.values()] }
  }
  return { ...build, categories: [merge('All core items', false), merge('All optional items', true)] }
}

// --------------------------------------------------------------------- stats

export function buildStats(build: Build, items: Items) {
  const mods = build.categories.flatMap((c) => c.mods)
  const ids = [...new Set(mods.map((m) => m.id))]
  const known = ids.flatMap((id) => items.get(id) ?? [])
  const annotated = mods.filter((m) => m.note)
  const count = (test: (i: Item) => boolean) => known.filter(test).length
  return {
    ids,
    items: mods.length,
    unique: ids.length,
    annotated: annotated.length,
    words: annotated.reduce((n, m) => n + m.note.split(/\s+/).length, 0),
    categories: build.categories.filter((c) => c.mods.length).length,
    optional: build.categories.filter((c) => c.mods.length && c.optional).length,
    slots: SLOTS.map((s) => count((i) => i.slot === s)),
    tiers: [1, 2, 3, 4].map((t) => count((i) => i.tier === t)),
    actives: count((i) => i.active),
    imbues: count((i) => i.imbue),
    quickBuy: quickBuy(build, items).length,
    coreCost: [...new Set(build.categories.filter((c) => !c.optional).flatMap((c) => c.mods.map((m) => m.id)))]
      .reduce((n, id) => n + (items.get(id)?.cost ?? 0), 0),
  }
}
