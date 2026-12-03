/**
 * Перетаскивание рекламного блока в визуальном редакторе: блок встаёт между абзацами
 * (верхнего уровня), а не внутрь них. Место показывается линией (`data-drop`, стиль
 * в `VisualEditor.module.css`); атрибуты служебные и в разметку не попадают.
 */
export type DropSpot = { node: Element; place: 'before' | 'after' } | null

/** Куда встанет блок, если отпустить его на высоте clientY. */
export function dropSpot(editor: HTMLElement, clientY: number, dragged: Element): DropSpot {
  const children = Array.from(editor.children).filter((child) => child !== dragged)
  for (const child of children) {
    const rect = child.getBoundingClientRect()
    if (clientY < rect.top + rect.height / 2) return { node: child, place: 'before' }
  }
  const last = children.at(-1)
  return last ? { node: last, place: 'after' } : null
}

/** Убрать линию места и отметку перетаскиваемого блока. */
export function clearDrop(editor: HTMLElement) {
  for (const node of editor.querySelectorAll('[data-drop], [data-dragging]')) {
    node.removeAttribute('data-drop')
    node.removeAttribute('data-dragging')
  }
}

/** Показать линию места (одну на редактор). */
export function showDrop(editor: HTMLElement, spot: DropSpot) {
  for (const node of editor.querySelectorAll('[data-drop]')) node.removeAttribute('data-drop')
  spot?.node.setAttribute('data-drop', spot.place)
}

/** Переставить блок на место. */
export function placeAt(element: Element, spot: DropSpot) {
  if (!spot) return
  if (spot.place === 'before') spot.node.before(element)
  else spot.node.after(element)
}

/** Рекламный блок под указателем (или null). */
export function promoAt(target: EventTarget | null, editor: HTMLElement | null) {
  const element =
    target instanceof Element ? target.closest<HTMLElement>('aside[data-promo]') : null
  return element && editor?.contains(element) ? element : null
}
