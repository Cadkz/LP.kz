'use client'

import { createContext, type ReactNode, useContext, useMemo, useState } from 'react'
import type { CourseGroup } from '@/lib/catalog'

type State = {
  groups: CourseGroup[]
  /** Выбранная группа; null — дат нет. */
  group: CourseGroup | null
  select: (id: number) => void
}

const Context = createContext<State>({ groups: [], group: null, select: () => undefined })

/**
 * Выбранная группа курса (аудит 15.12.2026): дату выбирают в блоке «Даты», а карточка записи и
 * полоса на телефоне сразу показывают её время, цену, места и условия брони. Сначала выбрана
 * ближайшая группа. Цены посчитал сервер, здесь только выбор.
 */
export function CourseGroups({
  groups,
  initial,
  children,
}: {
  groups: CourseGroup[]
  initial: number | null
  children: ReactNode
}) {
  const [id, setId] = useState(initial)
  const value = useMemo(
    () => ({ groups, group: groups.find((group) => group.id === id) ?? null, select: setId }),
    [groups, id],
  )
  return <Context value={value}>{children}</Context>
}

export const useCourseGroup = () => useContext(Context)
