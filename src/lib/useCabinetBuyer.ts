'use client'

import { type RefObject, useEffect, useState } from 'react'
import { useStudentName } from './studentName'

const FIELDS = ['name', 'phone', 'email'] as const

/**
 * Вошедшему в кабинет — его ФИО, телефон и почта в корзине (аудит 28.12.2026, № 9). Отдельным
 * запросом после показа страницы: сама корзина остаётся общей для всех и не становится медленнее, а
 * кто не входил, запроса не делает вовсе. Заполняем только пустые поля.
 */
export function useCabinetBuyer(form: RefObject<HTMLFormElement | null>) {
  const entered = useStudentName() !== null
  // Перерисовка корзины: кнопка внизу экрана на телефоне заново смотрит, что ещё не заполнено.
  const [, setFilled] = useState(false)
  useEffect(() => {
    if (!entered) return
    const controller = new AbortController()
    fetch('/api/cabinet/buyer', { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: Record<string, unknown> | null) => {
        for (const name of FIELDS) {
          const input = form.current?.elements.namedItem(`buyer.${name}`)
          const value = data?.[name]
          if (input instanceof HTMLInputElement && !input.value && typeof value === 'string')
            input.value = value
        }
        setFilled(true)
      })
      .catch(() => undefined)
    return () => controller.abort()
  }, [entered, form])
}
