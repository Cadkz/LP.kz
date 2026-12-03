'use client'

import { toast } from '@payloadcms/ui'
import { type ClipboardEvent, type DragEvent, type RefObject, useCallback } from 'react'
import { escapeHtml, htmlToMarkup, imageHtml, markupToHtml } from '@/domain/bodyHtml.mjs'
import { isOwnImage } from '@/domain/remoteImage.mjs'
import { command, insertBlock, insertHtml, restoreSelection, saveSelection } from './editorDom'
import { saveRemoteImage, uploadImage } from './mediaUpload'

/** Картинки, которые пришли в HTML без файла: из буфера (data:) или с диска (file:). */
const LOCAL_IMAGE = /<img\b[^>]*\ssrc\s*=\s*["']?(?:data:|file:)/i

/** В HTML из буфера только картинка, без текста: так кладёт «Копировать картинку» в браузере. */
function onlyImage(html: string) {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  return !doc.body.textContent?.trim() && doc.body.querySelectorAll('img').length <= 1
}

/**
 * Картинки с чужих сайтов в тексте → «Медиа» (сайт показывает только картинки из «Медиа»).
 * Не скачалась — убираем из текста и говорим, иначе она молча пропала бы со страницы.
 */
async function saveRemoteImages(editor: HTMLDivElement, sync: () => void) {
  const images = [...editor.querySelectorAll('img')].filter(
    (img) => !isOwnImage(img.getAttribute('src') ?? '', window.location.origin),
  )
  if (!images.length) return
  toast.info('Картинки с чужого сайта сохраняются в «Медиа»…')
  let failed = 0
  for (const img of images) {
    try {
      const saved = await saveRemoteImage(img.src, img.alt)
      img.setAttribute('src', saved.url)
      if (!img.alt) img.alt = saved.alt
    } catch (error) {
      failed++
      const holder = img.parentElement
      if (
        holder &&
        holder !== editor &&
        !holder.textContent?.trim() &&
        holder.childElementCount === 1
      )
        holder.remove()
      else img.remove()
      console.warn('Картинка по ссылке не скачалась', img.src, error)
    }
  }
  sync()
  if (failed)
    toast.error(
      `Не скачалось картинок: ${failed}. Сохраните их на компьютер и вставьте кнопкой «Картинка».`,
    )
  else toast.success('Картинки сохранены в «Медиа».')
}

/**
 * Вставка и перетаскивание в визуальный редактор. Текст из Word, Excel, сайтов чистится до
 * разметки сайта (заголовки, списки, ссылки, таблицы остаются; шрифты, цвета, жирный — нет).
 * Картинка-файл (скриншот из буфера, файл с компьютера) загружается в «Медиа» и встаёт в текст.
 * Картинка с чужого сайта («Копировать картинку», кусок страницы) скачивается в «Медиа».
 */
export function useEditorPaste(root: RefObject<HTMLDivElement | null>, sync: () => void) {
  return useCallback(
    async (event: ClipboardEvent<HTMLDivElement> | DragEvent<HTMLDivElement>) => {
      const data = 'clipboardData' in event ? event.clipboardData : event.dataTransfer
      const editor = root.current
      if (!data || !editor) return
      const files = [...data.files].filter((file) => file.type.startsWith('image/'))
      const html = data.getData('text/html')
      const text = data.getData('text/plain')
      const dropped = event.type === 'drop'
      // Перетаскивание текста внутри редактора — обычное поведение браузера.
      if (dropped && !files.length) return
      // Word и Excel кладут в буфер и HTML, и картинку-снимок: берём HTML.
      if (!files.length && !html && !text) return
      event.preventDefault()
      if ('clientX' in event) {
        const at = document.caretRangeFromPoint?.(event.clientX, event.clientY)
        const selection = window.getSelection()
        if (at && selection) {
          selection.removeAllRanges()
          selection.addRange(at)
        }
      }
      if (files.length && (!html || onlyImage(html))) {
        // Пока картинка загружается, курсор может уйти: запоминаем место вставки заранее.
        let place = saveSelection(editor)
        for (const file of files) {
          try {
            const image = await uploadImage(file)
            restoreSelection(editor, place)
            insertBlock(editor, imageHtml(image.url, image.alt))
            place = saveSelection(editor)
          } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Картинка не загрузилась.')
          }
        }
      } else if (html) {
        insertHtml(markupToHtml(htmlToMarkup(html)))
        if (LOCAL_IMAGE.test(html))
          toast.info(
            'Картинки из скопированного текста не вставились: загрузите их кнопкой «Картинка».',
          )
        sync()
        await saveRemoteImages(editor, sync)
      } else if (!/\n/.test(text.trim())) command('insertText', text)
      else
        insertHtml(
          text
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean)
            .map((line) => `<p>${escapeHtml(line)}</p>`)
            .join(''),
        )
      sync()
    },
    [root, sync],
  )
}
