'use client'

import { usePathname } from 'next/navigation'
import { ButtonLink } from '../Button/Button'

/**
 * «Выбрать курс» в шапке. На странице курса, в корзине и на оплате человек уже выбрал — там красная
 * только главная кнопка страницы, а эта белая с рамкой (аудит 25.12.2026, № 14).
 */
export function HeaderCta() {
  const path = usePathname()
  const chosen = /^\/(?:courses\/.|cart|pay\/)/.test(path ?? '')
  return (
    <ButtonLink href="/courses" size="sm" variant={chosen ? 'outline' : 'primary'}>
      Выбрать курс
    </ButtonLink>
  )
}
