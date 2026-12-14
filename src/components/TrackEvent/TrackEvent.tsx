'use client'

import { useEffect } from 'react'
import type { SiteEvent } from '@/domain/analytics.mjs'
import { trackOnce } from '@/lib/analytics'

type Props = { id: string; event: SiteEvent; value?: number; number?: string; course?: string }

/** Событие для счётчиков аналитики при показе страницы — один раз за сеанс. Ничего не показывает. */
export function TrackEvent({ id, event, value, number, course }: Props) {
  useEffect(() => {
    trackOnce(id, event, { value, number, course })
  }, [id, event, value, number, course])
  return null
}
