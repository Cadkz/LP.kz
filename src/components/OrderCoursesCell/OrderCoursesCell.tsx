'use client'

import type { DefaultCellComponentProps } from 'payload'

type Row = {
  courseTitle?: string | null
  items?: { courseTitle?: string | null; refusedAt?: string | null }[] | null
}

/** Колонка «Курс» в списке заказов (№ 44): названия курсов; отказались — с пометкой. */
export function OrderCoursesCell({ rowData }: DefaultCellComponentProps) {
  const row = rowData as Row | undefined
  const titles = row?.items?.length
    ? row.items.map((item) => `${item.courseTitle ?? 'Курс'}${item.refusedAt ? ' (отказ)' : ''}`)
    : [row?.courseTitle ?? '—']
  return <span>{titles.join('; ')}</span>
}
