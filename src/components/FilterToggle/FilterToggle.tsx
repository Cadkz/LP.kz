'use client'

import { SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import styles from './FilterToggle.module.css'

/**
 * Кнопка «Фильтры» каталога на телефоне: раскрывает тему, программу и формат (атрибут
 * data-open у формы — стили в CatalogFilter). От 640 px кнопки нет, поля видны всегда.
 * active — сколько фильтров выбрано (тогда форма сразу открыта).
 */
export function FilterToggle({ active }: { active: number }) {
  const [open, setOpen] = useState(active > 0)
  return (
    <button
      type="button"
      className={styles.toggle}
      aria-expanded={open}
      onClick={(event) => {
        const form = event.currentTarget.closest('form')
        const next = !open
        form?.toggleAttribute('data-open', next)
        setOpen(next)
      }}
    >
      <SlidersHorizontal size={20} strokeWidth={1.75} aria-hidden="true" />
      {open ? 'Скрыть фильтры' : 'Фильтры'}
      {active > 0 && <span className={styles.badge}>{active}</span>}
    </button>
  )
}
