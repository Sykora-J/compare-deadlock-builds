/** The item whose tooltip is open, shared by every view. */
export const tip = $state<{ id?: number; rect?: DOMRect; detail?: string }>({})

export function closeTip() {
  tip.id = undefined
}

/** Opens the tooltip on hover and tap (keyboard activation fires click too). */
export const tooltip = (params: { id: number; detail?: string }) => (node: HTMLElement) => {
  const show = () => Object.assign(tip, { detail: undefined }, params, { rect: node.getBoundingClientRect() })
  const enter = (e: PointerEvent) => e.pointerType === 'mouse' && show()
  const leave = (e: PointerEvent) => e.pointerType === 'mouse' && closeTip()
  node.addEventListener('pointerenter', enter)
  node.addEventListener('pointerleave', leave)
  node.addEventListener('click', show)
  return () => {
    node.removeEventListener('pointerenter', enter)
    node.removeEventListener('pointerleave', leave)
    node.removeEventListener('click', show)
  }
}
