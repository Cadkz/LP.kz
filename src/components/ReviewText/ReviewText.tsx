'use client'

import { useEffect, useRef, useState } from 'react'
import styles from './ReviewText.module.css'

/**
 * Текст отзыва: до шести строк и «Читать полностью», если он длиннее (аудит 15.12.2026). Короткий
 * отзыв — целиком, без кнопки. Полный текст всегда в разметке: его видят поисковики.
 */
export function ReviewText({ text }: { text: string }) {
  const quote = useRef<HTMLQuoteElement>(null)
  const [open, setOpen] = useState(false)
  const [long, setLong] = useState(false)
  useEffect(() => {
    const node = quote.current
    if (!node || open) return
    // Отзыв под «Показать ещё» меряем, когда он раскрылся; ширина поменялась — меряем заново.
    const observer = new ResizeObserver(() => {
      if (node.clientHeight) setLong(node.scrollHeight > node.clientHeight + 1)
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [open])
  return (
    <div className={styles.box}>
      <blockquote ref={quote} className={open ? styles.text : `${styles.text} ${styles.short}`}>
        {text}
      </blockquote>
      {long && (
        <button
          type="button"
          className={styles.toggle}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? 'Свернуть' : 'Читать полностью'}
        </button>
      )}
    </div>
  )
}
