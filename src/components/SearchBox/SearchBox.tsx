'use client'

import { Search, X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import {
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { SEARCH_MAX } from '@/domain/courseSearch.mjs'
import { useSiteSuggest } from '@/lib/useSiteSuggest'
import {
  type SearchGroup,
  type SearchOption,
  SearchSuggestions,
} from '../SearchSuggestions/SearchSuggestions'
import styles from './SearchBox.module.css'

type Props = {
  /** layer — поле в панели поиска из шапки; hero — крупное поле на первом экране главной. */
  variant: 'layer' | 'hero'
  /** Что уже ищем (страница /search): поле открывается с этим текстом. */
  initial?: string
  autoFocus?: boolean
  /** Переход по подсказке или на страницу результатов — панель поиска закрывается. */
  onNavigate?: () => void
  /** Escape в пустом поле — закрыть панель поиска. */
  onClose?: () => void
}

const searchHref = (query: string) => `/search?q=${encodeURIComponent(query.trim())}`

/**
 * Поле поиска по сайту с подсказками (комбобокс, как на cad.kz): стрелки выбирают строку,
 * Enter открывает её или страницу всех результатов, Escape закрывает подсказки. Без скриптов —
 * обычная форма на /search.
 */
export function SearchBox({ variant, initial = '', autoFocus, onNavigate, onClose }: Props) {
  const router = useRouter()
  const listId = useId()
  const root = useRef<HTMLFormElement>(null)
  const [value, setValue] = useState(initial)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const state = useSiteSuggest(value)

  const { groups, options, all } = useMemo(() => {
    const result = state.status === 'done' || state.status === 'loading' ? state.result : null
    if (!result) return { groups: [] as SearchGroup[], options: [] as SearchOption[], all: null }
    let n = 0
    const groups: SearchGroup[] = (['courses', 'trainers', 'news'] as const)
      .filter((key) => result[key].length > 0)
      .map((key) => ({
        key,
        options: result[key].map((s) => ({ id: `${listId}-${n++}`, href: s.href, suggestion: s })),
      }))
    const all = result.more
      ? { id: `${listId}-all`, href: searchHref(result.query), suggestion: null }
      : null
    const options = [...groups.flatMap((group) => group.options), ...(all ? [all] : [])]
    return { groups, options, all }
  }, [state, listId])

  // biome-ignore lint/correctness/useExhaustiveDependencies: новый набор подсказок — выбор сначала
  useEffect(() => setActive(-1), [options])

  // Нажали мимо поля и подсказок — подсказки закрываются.
  useEffect(() => {
    if (!open) return
    const onDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  function go(href: string) {
    setOpen(false)
    onNavigate?.()
    router.push(href)
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    const option = options[active]
    if (option) return go(option.href)
    if (value.trim()) go(searchHref(value))
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') {
      if (open && state.status !== 'idle') setOpen(false)
      else if (value) setValue('')
      else onClose?.()
      return
    }
    if (!options.length || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return
    event.preventDefault()
    setOpen(true)
    const step = event.key === 'ArrowDown' ? 1 : -1
    // Круг: поле (−1) → первая подсказка → … → последняя → снова поле.
    const slots = options.length + 1
    setActive((current) => ((current + 1 + step + slots) % slots) - 1)
  }

  // Что показать под полем: null — ничего (пусто или первый запрос ещё в пути).
  const panel =
    !open || state.status === 'idle' || (state.status === 'loading' && !state.result)
      ? null
      : state.status
  const shown = panel !== null
  const activeId = options[active]?.id ?? null

  return (
    <form
      ref={root}
      action="/search"
      method="get"
      className={variant === 'hero' ? `${styles.form} ${styles.hero}` : styles.form}
      onSubmit={onSubmit}
    >
      <div className={styles.field}>
        <Search size={20} strokeWidth={1.75} aria-hidden="true" className={styles.icon} />
        <input
          type="search"
          name="q"
          value={value}
          maxLength={SEARCH_MAX}
          placeholder="Курс или программа"
          aria-label="Поиск курсов, тренеров и новостей"
          role="combobox"
          aria-expanded={shown}
          aria-controls={listId}
          aria-activedescendant={shown && activeId ? activeId : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          enterKeyHint="search"
          // biome-ignore lint/a11y/noAutofocus: поле в панели поиска, которую человек сам открыл кнопкой
          autoFocus={autoFocus}
          className={styles.input}
          onChange={(event) => {
            setValue(event.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        {value && (
          <button
            type="button"
            className={styles.clear}
            aria-label="Очистить"
            onClick={() => setValue('')}
          >
            <X size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
        <button type="submit" className={styles.submit}>
          Найти
        </button>
      </div>
      {panel && (
        <div className={styles.dropdown}>
          <SearchSuggestions
            listId={listId}
            groups={groups}
            all={all}
            activeId={activeId}
            query={value.trim()}
            status={panel}
            onPick={() => {
              setOpen(false)
              onNavigate?.()
            }}
          />
        </div>
      )}
    </form>
  )
}
