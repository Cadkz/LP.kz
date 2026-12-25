'use client'

import { ArrowRight, GraduationCap, Info, Newspaper, UserRound } from 'lucide-react'
import Link from 'next/link'
import type { SearchSuggestion } from '@/lib/siteSearch'
import styles from './SearchSuggestions.module.css'

export type SearchOption = { id: string; href: string; suggestion: SearchSuggestion | null }
export type SearchGroup = {
  key: 'answers' | 'courses' | 'trainers' | 'news'
  options: SearchOption[]
}

const GROUPS = {
  answers: { title: 'Коротко', Icon: Info },
  courses: { title: 'Курсы', Icon: GraduationCap },
  trainers: { title: 'Тренеры', Icon: UserRound },
  news: { title: 'Новости', Icon: Newspaper },
} as const

type Props = {
  listId: string
  groups: SearchGroup[]
  /** «Все результаты» — последняя строка, если нашлось больше, чем в подсказках. */
  all: SearchOption | null
  activeId: string | null
  query: string
  status: 'loading' | 'done' | 'error'
  onPick: () => void
}

/**
 * Панель подсказок под полем поиска: группы «Коротко» (ответ на вопрос), «Курсы», «Тренеры», «Новости», строка «Все
 * результаты». Ничего не нашлось — куда идти дальше. Выбор стрелками ведёт SearchBox.
 */
export function SearchSuggestions({ listId, groups, all, activeId, query, status, onPick }: Props) {
  if (status === 'error') {
    return (
      <div className={styles.panel}>
        <p className={styles.empty}>Поиск сейчас не отвечает. Нажмите «Найти» ещё раз.</p>
      </div>
    )
  }
  if (status === 'done' && groups.length === 0) {
    return (
      <div className={styles.panel}>
        <p className={styles.empty}>
          По запросу «{query}» ничего не нашли. Попробуйте название программы — Revit, AutoCAD, 1С —
          или{' '}
          <Link href="/courses" className={styles.link} onClick={onPick}>
            откройте весь каталог
          </Link>
          .
        </p>
      </div>
    )
  }
  return (
    <div className={styles.panel} aria-busy={status === 'loading'}>
      <div id={listId} role="listbox" aria-label="Подсказки поиска">
        {groups.map((group) => {
          const { title, Icon } = GROUPS[group.key]
          return (
            // biome-ignore lint/a11y/useSemanticElements: группа строк внутри listbox, fieldset тут не подходит
            <div key={group.key} role="group" aria-label={title} className={styles.group}>
              <span className={styles.groupTitle} aria-hidden="true">
                {title}
              </span>
              {group.options.map((option) => (
                <Link
                  key={option.id}
                  id={option.id}
                  href={option.href}
                  role="option"
                  aria-selected={option.id === activeId}
                  tabIndex={-1}
                  className={styles.option}
                  onClick={onPick}
                >
                  <Icon size={16} strokeWidth={1.75} aria-hidden="true" className={styles.icon} />
                  <span className={styles.text}>
                    <span className={styles.title}>{option.suggestion?.title}</span>
                    {option.suggestion?.note && (
                      <span className={styles.note}>{option.suggestion.note}</span>
                    )}
                  </span>
                </Link>
              ))}
            </div>
          )
        })}
        {all && (
          <Link
            id={all.id}
            href={all.href}
            role="option"
            aria-selected={all.id === activeId}
            tabIndex={-1}
            className={styles.all}
            onClick={onPick}
          >
            Все результаты по запросу «{query}»
            <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        )}
      </div>
    </div>
  )
}
