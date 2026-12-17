'use client'

import { useEffect, useRef } from 'react'

/**
 * Форма вокруг отправляется сама, как только в списке выбрали другое значение: кнопка «Показать» не
 * нужна. Без скриптов остаётся обычная кнопка (её рисует сама форма в noscript).
 */
export function AutoSubmit() {
  const mark = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const form = mark.current?.closest('form')
    if (!form) return
    const send = (event: Event) => {
      if (event.target instanceof HTMLSelectElement) form.requestSubmit()
    }
    form.addEventListener('change', send)
    return () => form.removeEventListener('change', send)
  }, [])
  return <span ref={mark} hidden />
}
