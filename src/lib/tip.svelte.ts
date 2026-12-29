/** The item whose tooltip is open, shared by every view. */
export const tip = $state<{ id?: number; rect?: DOMRect; detail?: string; pinned?: boolean }>({})

export function closeTip() {
  tip.id = undefined
}

/** Hover shows the tooltip. Tap, click or keyboard activation pins it, so long ones can be scrolled. */
export const tooltip = (params: { id: number; detail?: string }) => (node: HTMLElement) => {
  const show = (pinned: boolean) => Object.assign(tip, { detail: undefined }, params, { rect: node.getBoundingClientRect(), pinned })
  const isHover = (e: PointerEvent) => e.pointerType === 'mouse' && !(tip.pinned && tip.id !== undefined)
  const enter = (e: PointerEvent) => isHover(e) && show(false)
  const leave = (e: PointerEvent) => isHover(e) && closeTip()
  const pin = () => show(true)
  node.addEventListener('pointerenter', enter)
  node.addEventListener('pointerleave', leave)
  node.addEventListener('click', pin)
  return () => {
    node.removeEventListener('pointerenter', enter)
    node.removeEventListener('pointerleave', leave)
    node.removeEventListener('click', pin)
  }
}
