import { expect, test } from 'vitest'
import type { Build, Category, Item, Slot } from './api'
import { abilitySteps, alignSequences, buildStats, itemDiff, matchCategories, quickBuy, withoutSections } from './diff'

const item = (id: number, tier: number, slot: Slot = 'spirit', components: number[] = []): Item => ({
  id, tier, slot, components, name: `Item ${id}`, cost: tier * 800, image: '', active: false, imbue: false, sections: [],
})
// Ids 1x are tier 1, 2x tier 2 and so on. 21 is built from 11.
const items = new Map(
  [11, 12, 13, 14, 21, 22, 23, 31, 32, 33, 41, 42, 43].map((id) => [id, item(id, Math.floor(id / 10), 'spirit', id === 21 ? [11] : [])]),
)
const cat = (name: string, ids: number[], optional = false): Category => ({
  name, optional, description: '', mods: ids.map((id) => ({ id, note: '' })),
})
const build = (id: number, ...categories: Category[]): Build => ({
  id, categories, heroId: 1, version: 1, name: `Build ${id}`, description: '', updated: 0, abilityOrder: [],
})
const summary = (rows: ReturnType<typeof alignSequences>) =>
  rows.map((r) => r.map((c) => (c ? `${c.id}:${c.status}` : '-')).join(' '))

test('an inserted item does not mark later items as moved', () => {
  expect(summary(alignSequences([[1, 2, 3], [1, 9, 2, 3]], 0))).toEqual(['1:same 1:same', '- 9:only', '2:same 2:same', '3:same 3:same'])
})

test('a replaced item sits beside the item it replaced', () => {
  expect(summary(alignSequences([[1, 2, 3], [1, 9, 3]], 0))).toEqual(['1:same 1:same', '2:only 9:only', '3:same 3:same'])
})

test('only the item that jumped is moved', () => {
  const rows = alignSequences([[1, 2, 3, 4], [4, 1, 2, 3]], 0)
  expect(rows.flat().filter((c) => c?.status === 'moved').map((c) => c!.id)).toEqual([4, 4])
  expect(rows.flatMap((r) => r[1] ?? []).find((c) => c.id === 4)!.shift).toBe(-3)
})

test('every list keeps all its items in order, whatever the base', () => {
  const lists = [[1, 2, 3, 4, 5], [5, 9, 1, 3, 8, 7], [2, 1], []]
  for (const base of lists.keys()) {
    const rows = alignSequences(lists, base)
    lists.forEach((list, b) => expect(rows.flatMap((r) => r[b]?.id ?? [])).toEqual(list))
  }
})

test('stages match by content and order, not by name', () => {
  const a = build(1, cat('Lane', [11, 12, 13]), cat('Mid', [21, 22, 31]), cat('Late', [41, 42]))
  const b = build(2, cat('前期', [12, 13, 14]), cat('中期', [23, 32]), cat('後期', [43, 42]))
  expect(matchCategories([a, b], 0, items).map((r) => r.cats.map((c) => c?.name))).toEqual([['Lane', '前期'], ['Mid', '中期'], ['Late', '後期']])
})

test('matching never drops or repeats a category', () => {
  const a = build(1, cat('Lane', [11]), cat('Situational', [31, 32], true))
  const b = build(2, cat('A', [41]), cat('B', [31, 11], true), cat('C', []), cat('D', [12]))
  const c = build(3, cat('', [22]), cat('', [23], true))
  const rows = matchCategories([a, b, c], 0, items)
  for (const [i, x] of [a, b, c].entries()) {
    expect(new Set(rows.flatMap((r) => r.cats[i] ?? []))).toEqual(new Set(x.categories))
    expect(rows.flatMap((r) => r.cats[i] ?? [])).toHaveLength(x.categories.length)
  }
})

test('an item in another category is moved, not missing', () => {
  const a = build(1, cat('Lane', [11, 12]), cat('Late', [41, 42]))
  const b = build(2, cat('Lane', [11, 41]), cat('Late', [42, 43]))
  const rows = matchCategories([a, b], 0, items)
  const status = (row: number, b_: number, id: number) => itemDiff([a, b], rows, rows[row], b_, 0, id).status
  expect([status(0, 1, 11), status(0, 1, 41), status(1, 1, 43), status(0, 0, 12), status(1, 0, 41)]).toEqual(['same', 'moved', 'only', 'only', 'moved'])
})

test('quick buy skips optional categories and buys components first', () => {
  expect(quickBuy(build(1, cat('Lane', [12, 21]), cat('Opt', [31], true), cat('Late', [11, 41])), items)).toEqual([12, 11, 21, 41])
})

test('stats count annotations per placed item', () => {
  const b = build(1, cat('Lane', [11, 12]), cat('Opt', [11], true))
  b.categories[0].mods[0].note = 'buy this first'
  expect(buildStats(b, items)).toMatchObject({ items: 3, unique: 2, annotated: 1, words: 3, coreCost: 1600 })
})

test('with three builds, a base item one other build has is not "only in base"', () => {
  const abc = [build(1, cat('Lane', [11, 12, 13])), build(2, cat('Lane', [11, 12])), build(3, cat('Lane', [11]))]
  const rows = matchCategories(abc, 0, items)
  expect([11, 12, 13].map((id) => itemDiff(abc, rows, rows[0], 0, 0, id).status)).toEqual(['same', 'some', 'only'])
  expect(alignSequences([[11, 12, 13], [11, 12], [11]], 0).map((r) => r[0]?.status)).toEqual(['same', 'some', 'only'])
})

test('ability order keeps the first pass and drops leftovers and other heroes', () => {
  const hero = { id: 1, name: '', icon: '', abilities: [7, 8] }
  const abilityOrder = [[7, 0], [7, 1], [99, 0], [8, 0], [7, 2], [8, 0], [7, 0], [8, 1], [7, 1]].map(([id, points]) => ({ id, points }))
  expect(abilitySteps({ ...build(1), abilityOrder }, hero)).toEqual([70, 71, 80, 72, 81])
})

test('ignoring sections lists core items in order, then optional ones, without repeats', () => {
  const b = withoutSections(build(1, cat('Lane', [11, 12]), cat('Opt', [31, 11], true), cat('Late', [41, 11]), cat('Opt 2', [32], true)))
  expect(b.categories.map((c) => c.mods.map((m) => m.id))).toEqual([[11, 12, 41], [31, 11, 32]])
})
