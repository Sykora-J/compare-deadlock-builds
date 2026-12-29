const API = 'https://api.deadlock-api.com/v1'

/** Keeps a crafted link from making visitors flood the API. */
export const MAX_BUILDS = 8

export type Slot = 'weapon' | 'vitality' | 'spirit'

export interface TooltipSection {
  type: string
  text: string // plain text, **bold** marks highlights
  props: { value: string; label: string; key: boolean }[]
}

export interface Item {
  id: number
  name: string
  slot: Slot
  tier: number
  cost: number
  image: string
  active: boolean
  imbue: boolean
  components: number[]
  sections: TooltipSection[]
}

export interface Hero {
  id: number
  name: string
  icon: string
  abilities: number[] // the four signature abilities, in slot order
}

export interface Mod {
  id: number
  note: string
}

export interface Category {
  name: string
  description: string
  optional: boolean
  mods: Mod[]
}

export interface Build {
  id: number
  heroId: number
  version: number
  name: string
  description: string
  updated: number
  categories: Category[]
  abilityOrder: { id: number; points: number }[] // points 0 = unlock
}

export interface Db {
  items: Map<number, Item> // shop items and hero abilities
  heroes: Map<number, Hero>
}

async function get(path: string) {
  const res = await fetch(API + path)
  if (res.status === 429 || res.status === 503) throw new Error('The Deadlock API is busy. Try again in a moment.')
  if (!res.ok) throw new Error(`Deadlock API error ${res.status}`)
  return res.json()
}

const plain = (html = '') =>
  html
    .replace(/<svg[\s\S]*?<\/svg>/g, '')
    .replace(/<br\s*\/?>/g, '\n')
    .replace(/<span class="highlight[^>]*>([\s\S]*?)<\/span>/g, '**$1**')
    .replace(/<[^>]+>/g, '')
    .replace(/[^\S\n]+/g, ' ')
    .trim()

function slimSections(raw: any): TooltipSection[] {
  return (raw.tooltip_sections ?? []).flatMap((s: any) =>
    (s.section_attributes ?? []).map((a: any) => {
      const keys = new Set<string>([...(a.elevated_properties ?? []), ...(a.important_properties ?? [])])
      const props = [...new Set([...keys, ...(a.properties ?? [])])].flatMap((name) => {
        const p = raw.properties?.[name]
        if (!p?.label || p.value == null || +p.value === 0) return []
        const sign = p.prefix?.includes('sign') && !String(p.value).startsWith('-') ? '+' : ''
        const value = String(p.value).replace(/[a-z]+$/i, '')
        return [{ value: sign + value + (p.postfix ?? ''), label: p.label, key: keys.has(name) }]
      })
      return { type: s.section_type ?? '', text: plain(a.loc_string), props }
    }),
  )
}

export function slimItems(raw: any[]): Item[] {
  const idByClass = new Map(raw.map((r) => [r.class_name, r.id]))
  return raw
    .filter((r) => r.type === 'upgrade' && (r.shop_image_webp || r.shopable))
    .map((r) => ({
      id: r.id,
      name: r.name,
      slot: r.item_slot_type,
      tier: r.item_tier,
      cost: r.cost ?? 0,
      image: r.shop_image_webp ?? r.image_webp,
      active: !!r.is_active_item,
      imbue: !!r.imbue,
      components: (r.component_items ?? []).map((c: string) => idByClass.get(c)).filter(Boolean),
      sections: slimSections(r),
    }))
}

/** An upgrade without its own text only lists numbers, e.g. "-10s Cooldown". */
const upgradeText = (raw: any, tier: number) =>
  plain(raw.description?.[`t${tier + 1}_desc`]) ||
  (raw.upgrades?.[tier]?.property_upgrades ?? [])
    .map(({ name, bonus }: any) => {
      const p = raw.properties?.[name]
      const value = String(bonus)
      return `${value.startsWith('-') ? '' : '+'}${value}${/[a-z%]$/i.test(value) ? '' : (p?.postfix ?? '')} ${p?.label ?? name}`
    })
    .join('\n')

/** Abilities take the shape of items, so tooltips and lists work for both. */
export const slimAbility = (raw: any): Item => ({
  id: raw.id,
  name: raw.name,
  slot: 'spirit',
  tier: 0,
  cost: 0,
  image: raw.image_webp ?? raw.image,
  active: false,
  imbue: false,
  components: [],
  sections: [
    { type: '', text: plain(raw.description?.desc), props: [] },
    ...[1, 2, 5].map((points, i) => ({ type: `${points} point${i ? 's' : ''}`, text: upgradeText(raw, i), props: [] })),
  ],
})

const DB_KEY = 'build-compare-db-v2'
const DB_TTL = 24 * 3600e3

/** Items, abilities and heroes: two requests at most once a day, then served from localStorage. */
export async function loadDb(): Promise<Db> {
  const toDb = (d: { items: Item[]; heroes: Hero[] }): Db => ({
    items: new Map(d.items.map((i) => [i.id, i])),
    heroes: new Map(d.heroes.map((h) => [h.id, h])),
  })
  const cached = JSON.parse(localStorage.getItem(DB_KEY) ?? 'null')
  if (cached && Date.now() - cached.at < DB_TTL) return toDb(cached)
  try {
    const [items, heroes] = await Promise.all([
      get('/assets/items'),
      get('/assets/heroes?only_active=true'),
    ])
    const byClass = new Map<string, any>(items.map((i: any) => [i.class_name, i]))
    const signatures = (h: any) => [1, 2, 3, 4].flatMap((n) => byClass.get(h.items[`signature${n}`]) ?? [])
    const data = {
      at: Date.now(),
      items: [...slimItems(items), ...heroes.flatMap(signatures).map(slimAbility)],
      heroes: heroes
        .map((h: any) => ({ id: h.id, name: h.name, icon: h.images.icon_image_small_webp, abilities: signatures(h).map((a) => a.id) }))
        .sort((a: Hero, b: Hero) => a.name.localeCompare(b.name)),
    }
    localStorage.setItem(DB_KEY, JSON.stringify(data))
    return toDb(data)
  } catch (e) {
    if (cached) return toDb(cached) // a day-old database beats no database
    throw e
  }
}

/** "#Citadel_HeroBuilds_EarlyGame" -> "Early Game" */
const categoryName = (name: string) =>
  name.replace(/^#Citadel_HeroBuilds_/, '').replace(/([a-z])([A-Z])/g, '$1 $2')

export function slimBuild({ hero_build: b }: any): Build {
  return {
    id: b.hero_build_id,
    heroId: b.hero_id,
    version: b.version,
    name: b.name,
    description: b.description ?? '',
    updated: b.last_updated_timestamp * 1000,
    categories: b.details.mod_categories.map((c: any) => ({
      name: categoryName(c.name ?? ''),
      description: c.description ?? '',
      optional: !!c.optional,
      mods: (c.mods ?? []).map((m: any) => ({ id: m.ability_id, note: m.annotation?.trim() ?? '' })),
    })),
    abilityOrder: (b.details.ability_order?.currency_changes ?? []).map((c: any) => ({
      id: c.ability_id,
      points: c.currency_type === 2 ? 0 : -c.delta,
    })),
  }
}

// Search results already contain whole builds, so adding one from search costs no request.
const builds = new Map<number, Build>()

export async function loadBuild(id: number): Promise<Build> {
  const hit = builds.get(id)
  if (hit) return hit
  const [raw] = await get(`/builds?build_id=${id}&only_latest=true`)
  if (!raw) throw new Error(`Build ${id} was not found`)
  const build = slimBuild(raw)
  builds.set(id, build)
  return build
}

export async function searchBuilds(name: string, heroId: number | undefined): Promise<Build[]> {
  const q = new URLSearchParams({
    only_latest: 'true',
    sort_by: 'updated_at',
    sort_direction: 'desc',
    limit: '50',
  })
  if (name) q.set('search_name', name)
  if (heroId) q.set('hero_id', String(heroId))
  const found = (await get(`/builds?${q}`)).map(slimBuild)
  for (const b of found) builds.set(b.id, b)
  return found
}
