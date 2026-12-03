import type { CourseActionKind } from '@/lib/catalog'
import { ButtonLink } from '../Button/Button'

const LABELS: Record<CourseActionKind, string> = {
  sale: 'Записаться',
  reserve: 'Записаться в резерв',
  corporate: 'Корпоративный запуск',
}

type Props = {
  action: CourseActionKind
  course: string
  launch?: string | null
  size?: 'md' | 'sm'
  block?: boolean
}

/**
 * Кнопка курса по статусу (ТЗ): «Записаться» — есть запуск в продаже; «Записаться в резерв» —
 * старт позже 3 месяцев; «Корпоративный запуск» — дат нет, группа от 5 человек. Пока заявки
 * не подключены (этапы 3–4), все ведут на «Контакты» с названием курса в адресе.
 */
export function CourseAction({ action, course, launch, size, block }: Props) {
  const params = new URLSearchParams({ course, request: action })
  if (launch) params.set('launch', launch)
  return (
    <ButtonLink
      href={`/contacts?${params}`}
      variant={action === 'sale' ? 'primary' : 'outline'}
      size={size}
      block={block}
    >
      {LABELS[action]}
    </ButtonLink>
  )
}
