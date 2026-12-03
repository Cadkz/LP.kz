'use client'

import { type DragEvent, type MouseEvent, type RefObject, useRef, useState } from 'react'
import { htmlToMarkup, markupToHtml } from '@/domain/bodyHtml.mjs'
import { parsePromo, promoMarkup } from '@/domain/promoBlock.mjs'
import { insertBlock, restoreSelection, saveSelection } from './editorDom'
import { clearDrop, dropSpot, placeAt, promoAt, showDrop } from './promoDrag'

/** Поля окошка рекламного блока; текст — строки через перенос. */
export type PromoValues = {
  title: string
  text: string
  label: string
  href: string
  contacts: boolean
}

const EMPTY_PROMO: PromoValues = { title: '', text: '', label: '', href: '', contacts: true }

type Open = { initial: PromoValues; element: HTMLElement | null }

/** Поля окошка из блока в редакторе (как он сохранится в разметку). */
function valuesOf(element: HTMLElement): PromoValues {
  const promo = parsePromo(htmlToMarkup(element.outerHTML, { bold: true }))
  if (!promo) return EMPTY_PROMO
  return {
    title: promo.title,
    text: promo.text.join('\n'),
    label: promo.button?.label ?? '',
    href: promo.button?.href ?? '',
    contacts: promo.contacts,
  }
}

/**
 * Рекламный блок в визуальном редакторе: кнопка на панели открывает окошко для нового блока,
 * нажатие на вставленный блок — для правки (там же «Выше» / «Ниже»), блок можно перетащить
 * мышкой между абзацами. Блоков в тексте может быть сколько угодно. Блок собирается из полей той же разметкой, что
 * хранится в поле «Текст» (`domain/promoBlock.mjs`), и показывается через `markupToHtml`.
 */
export function useEditorPromo(root: RefObject<HTMLDivElement | null>, sync: () => void) {
  const [open, setOpen] = useState<Open | null>(null)
  const range = useRef<Range | null>(null)
  const dragged = useRef<HTMLElement | null>(null)

  const openNew = () => {
    if (!root.current) return
    range.current = saveSelection(root.current)
    setOpen({ initial: EMPTY_PROMO, element: null })
  }

  /** Нажатие внутри редактора: на рекламный блок — открыть его для правки. */
  const onEditorClick = (event: MouseEvent<HTMLDivElement>) => {
    const element = promoAt(event.target, root.current)
    if (!element) return
    event.preventDefault()
    setOpen({ initial: valuesOf(element), element })
  }

  const submit = (values: PromoValues) => {
    const editor = root.current
    const element = open?.element
    setOpen(null)
    if (!editor) return
    const html = markupToHtml(
      promoMarkup({
        title: values.title,
        text: values.text,
        button: { label: values.label, href: values.href },
        contacts: values.contacts,
      }),
    )
    if (element && editor.contains(element)) {
      const template = document.createElement('template')
      template.innerHTML = html
      element.replaceWith(template.content)
    } else {
      restoreSelection(editor, range.current)
      insertBlock(editor, html)
    }
    sync()
  }

  /** «Выше» / «Ниже» в окошке: на один абзац (блок верхнего уровня), окошко остаётся открытым. */
  const move = (direction: -1 | 1) => {
    const element = open?.element
    if (!element) return
    const sibling = direction < 0 ? element.previousElementSibling : element.nextElementSibling
    if (!sibling) return
    if (direction < 0) sibling.before(element)
    else sibling.after(element)
    element.scrollIntoView({ block: 'nearest' })
    setOpen({ ...open })
    sync()
  }

  const onDragStart = (event: DragEvent<HTMLDivElement>) => {
    const element = promoAt(event.target, root.current)
    if (!element) return
    dragged.current = element
    element.setAttribute('data-dragging', '1')
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', '')
  }

  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    const editor = root.current
    if (!dragged.current || !editor) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    showDrop(editor, dropSpot(editor, event.clientY, dragged.current))
  }

  /** Отпустили перетаскиваемый блок: true — обработано здесь (картинки и текст — дальше). */
  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    const editor = root.current
    const element = dragged.current
    if (!editor || !element) return false
    event.preventDefault()
    const spot = dropSpot(editor, event.clientY, element)
    dragged.current = null
    clearDrop(editor)
    placeAt(element, spot)
    sync()
    return true
  }

  const onDragEnd = () => {
    dragged.current = null
    if (root.current) clearDrop(root.current)
  }

  const remove = () => {
    open?.element?.remove()
    setOpen(null)
    sync()
  }

  return {
    open,
    openNew,
    onEditorClick,
    submit,
    remove,
    move,
    drag: { onDragStart, onDragOver, onDrop, onDragEnd },
    cancel: () => setOpen(null),
  }
}
