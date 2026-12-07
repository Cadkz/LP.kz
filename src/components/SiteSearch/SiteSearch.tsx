'use client'

import { Search, X } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { SearchHint } from '@/lib/searchHints'
import { Container } from '../Container/Container'
import { SearchBox } from '../SearchBox/SearchBox'
import { SearchHints } from '../SearchHints/SearchHints'
import styles from './SiteSearch.module.css'

/**
 * Поиск в шапке (как на cad.kz, решение 08.12.2026). От 640 px — широкое поле прямо в первой
 * строке: подсказки и «Часто ищут» выпадают под ним. На телефоне — лупа: панель с полем
 * опускается сверху поверх страницы; Escape, крестик или клик по затемнению — закрыть.
 * Панель выносится в body: у закреплённой шапки backdrop-filter, внутри неё fixed не работает.
 */
export function SiteSearch({ hints }: { hints: SearchHint[] }) {
  const [open, setOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const pathname = usePathname()
  useEffect(() => setMounted(true), [])

  const close = useCallback(() => setOpen(false), [])

  // biome-ignore lint/correctness/useExhaustiveDependencies: перешли на другую страницу — панель закрыта
  useEffect(() => setOpen(false), [pathname])

  useEffect(() => {
    if (!open) return
    const root = document.documentElement
    root.dataset.scrollLocked = 'true'
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !(event.target instanceof HTMLInputElement)) close()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      delete root.dataset.scrollLocked
      document.removeEventListener('keydown', onKey)
    }
  }, [open, close])

  return (
    <>
      <div className={styles.inline}>
        <SearchBox variant="inline" hints={hints} />
      </div>
      <button
        type="button"
        className={styles.toggle}
        aria-label="Поиск по сайту"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <Search size={24} strokeWidth={1.75} aria-hidden="true" />
      </button>
      {mounted &&
        open &&
        createPortal(
          <div className={styles.root}>
            <button
              type="button"
              className={styles.backdrop}
              aria-label="Закрыть поиск"
              tabIndex={-1}
              onClick={close}
            />
            <div className={styles.panel} role="dialog" aria-modal="true" aria-label="Поиск">
              <Container className={styles.inner}>
                <div className={styles.row}>
                  <div className={styles.box}>
                    <SearchBox variant="layer" autoFocus onNavigate={close} onClose={close} />
                  </div>
                  <button
                    type="button"
                    className={styles.close}
                    aria-label="Закрыть поиск"
                    onClick={close}
                  >
                    <X size={24} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
                <SearchHints hints={hints} onPick={close} />
              </Container>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
