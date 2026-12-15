'use client'

import { useEffect } from 'react'
import { track, trackOnce } from '@/lib/analytics'

/**
 * Нажатия, у которых нет своего кода: ссылки WhatsApp на всём сайте и раскрытие модулей программы
 * курса (раз за сеанс на страницу). Один слушатель на документ, ничего не показывает.
 */
export function ClickTracker() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return
      if (event.target.closest('a[href*="wa.me/"], a[href*="api.whatsapp.com"]')) {
        track('whatsapp_click')
        return
      }
      if (event.target.closest('#program summary'))
        trackOnce(window.location.pathname, 'program_open', {
          course: window.location.pathname.split('/').at(-1),
        })
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])
  return null
}
