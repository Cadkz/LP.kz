'use client'

import { Search, X } from 'lucide-react'
import { Children, type ReactNode, useState } from 'react'
import { matchesSearch } from '@/domain/courseSearch.mjs'
import { plural } from '@/domain/homeStats.mjs'
import { Button } from '../Button/Button'
import styles from './TrainerList.module.css'

/** Сколько тренеров видно сразу (мобильный аудит 08.12.2026: первые 8–12). */
const FIRST = 12

type Props = {
  /** Карточки тренеров (TrainerCard), отрисованы на сервере. */
  children: ReactNode
  /** Для поиска, в том же порядке: имя, должность, опыт, что ведёт. */
  names: string[]
  /** Программы каждого тренера, в том же порядке: для кнопок отбора. */
  programs: string[][]
}

/**
 * Список тренеров: поиск по имени и курсам, кнопки программ, сетка (на телефоне — две колонки), первые 12 и
 * «Показать ещё». Все карточки в разметке (их видят поисковики), скрываются только стилями и
 * поиском.
 */
export function TrainerList({ children, names, programs }: Props) {
  const [query, setQuery] = useState('')
  const [all, setAll] = useState(false)
  const [program, setProgram] = useState<string | null>(null)
  const cards = Children.toArray(children)
  const found = cards.filter(
    (_, i) =>
      matchesSearch(query, [names[i] ?? '']) && (!program || (programs[i] ?? []).includes(program)),
  )
  const searching = query.trim().length > 0 || program !== null
  const tally = new Map<string, number>()
  for (const name of programs.flat()) tally.set(name, (tally.get(name) ?? 0) + 1)
  const options = [...tally].sort((a, b) => b[1] - a[1])
  const rest = cards.length - FIRST
  const limited = !all && !searching && rest > 0
  return (
    <>
      {cards.length > FIRST / 2 && (
        <div className={styles.search}>
          <label className={styles.field}>
            <Search size={20} strokeWidth={1.75} className={styles.icon} aria-hidden />
            <input
              type="search"
              className={styles.input}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Имя тренера или программа"
              aria-label="Найти тренера"
              enterKeyHint="search"
            />
            {query && (
              <button
                type="button"
                className={styles.clear}
                onClick={() => setQuery('')}
                aria-label="Очистить"
              >
                <X size={16} strokeWidth={1.75} aria-hidden />
              </button>
            )}
          </label>
          {options.length > 1 && (
            <div className={styles.chips}>
              {[null, ...options.map(([name]) => name)].map((name) => (
                <button
                  key={name ?? 'all'}
                  type="button"
                  className={styles.chip}
                  aria-pressed={program === name}
                  onClick={() => setProgram(name)}
                >
                  {name ?? 'Все'}
                </button>
              ))}
            </div>
          )}
          {searching && (
            <p className={styles.note} aria-live="polite">
              {found.length
                ? `Найдено: ${found.length} ${plural(found.length, 'тренер', 'тренера', 'тренеров')}`
                : 'Никого не нашли — попробуйте фамилию или название программы.'}
            </p>
          )}
        </div>
      )}
      <h2 className="visually-hidden">Список тренеров</h2>
      <ul className={styles.grid} data-limited={limited ? '' : undefined}>
        {found}
      </ul>
      {limited && (
        <div className={styles.more}>
          <Button variant="outline" onClick={() => setAll(true)}>
            Показать ещё {rest} {plural(rest, 'тренера', 'тренеров', 'тренеров')}
          </Button>
        </div>
      )}
    </>
  )
}
