'use client'

import { useRowLabel } from '@payloadcms/ui'
import { dateToDay } from '@/domain/launchSync.mjs'

type Row = { date?: string; title?: string; recording?: string }

/** Подпись урока в админке: «Урок 3 · 13.01.2027 · тема · запись есть». */
export function LessonRowLabel() {
  const { data, rowNumber } = useRowLabel<Row>()
  const day = dateToDay(data?.date).split('-').reverse().join('.')
  return (
    <span>
      {[`Урок ${(rowNumber ?? 0) + 1}`, day, data?.title, data?.recording && 'запись есть']
        .filter(Boolean)
        .join(' · ')}
    </span>
  )
}
