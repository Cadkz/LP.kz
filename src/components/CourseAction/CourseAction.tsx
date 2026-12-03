import type { CourseActionKind } from '@/lib/catalog'
import { ButtonLink } from '../Button/Button'

const LABELS: Record<CourseActionKind, string> = {
  sale: 'Записаться',
  reserve: 'Записаться в резерв',
  corporate: 'Корпоративный запуск',
}

/** Кнопка курса → вид заявки на странице /request. */
const KINDS: Record<CourseActionKind, string> = {
  sale: 'signup',
  reserve: 'reserve',
  corporate: 'corporate',
}

type Props = {
  action: CourseActionKind
  course: string
  launch?: number | null
  size?: 'md' | 'sm'
  block?: boolean
}

/**
 * Кнопка курса по статусу (ТЗ): «Записаться» — есть запуск в продаже → оформление заказа /order
 * (сделка в Битрикс24); «Записаться в резерв» — старт позже 3 месяцев; «Корпоративный запуск» —
 * дат нет, группа от 5 человек. Резерв и корпоративный — форма заявки /request (лид).
 */
export function CourseAction({ action, course, launch, size, block }: Props) {
  const params = new URLSearchParams(
    action === 'sale' ? { course } : { kind: KINDS[action], course },
  )
  if (launch && action !== 'corporate') params.set('launch', String(launch))
  return (
    <ButtonLink
      href={`${action === 'sale' ? '/order' : '/request'}?${params}`}
      variant={action === 'sale' ? 'primary' : 'outline'}
      size={size}
      block={block}
    >
      {LABELS[action]}
    </ButtonLink>
  )
}
