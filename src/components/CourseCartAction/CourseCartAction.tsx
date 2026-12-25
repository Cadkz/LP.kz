import type { CourseActionKind, CourseCard } from '@/lib/catalog'
import { AddToCart } from '../AddToCart/AddToCart'

const LABELS: Record<CourseActionKind, { md: string; sm: string }> = {
  sale: { md: 'Записаться на курс', sm: 'Записаться' },
  reserve: { md: 'Записаться в резерв', sm: 'В резерв' },
  corporate: { md: 'Узнать ближайшие даты', sm: 'Заявка' },
}
/** Курс в записи: дат у него не бывает (аудит 25.12.2026, № 5). */
const RECORDED = { md: 'Узнать цену и условия', sm: 'Узнать цену' }

type Props = {
  size?: 'md' | 'sm' | 'lg'
  block?: boolean
  /** Надпись, когда курс уже в корзине (AddToCart); нет — зелёная метка «В корзине». */
  checkout?: string
  /** Вид кнопки; нет — по статусу: запись открыта — красная, иначе белая с рамкой. */
  variant?: 'primary' | 'outline' | 'accent'
  /** Курс в записи — своя надпись. */
  recorded?: boolean
} & (
  | { card: CourseCard; course?: never; action?: never; launch?: never }
  | { card?: never; course: string; action: CourseActionKind; launch: number | null }
)

/**
 * Кнопка курса по статусу (с 07.12 — всё через корзину): запись открыта — «Записаться» (14.12); старт
 * позже 3 месяцев — «Записаться в резерв» (без оплаты); дат нет — «Оставить заявку» (без даты,
 * менеджер подберёт группу). Курс — целиком (ближайший запуск) или конкретный запуск из списка.
 */
export function CourseCartAction(props: Props) {
  const action = props.card ? props.card.action : props.action
  const course = props.card ? props.card.slug : props.course
  const launch = props.card
    ? action === 'corporate'
      ? null
      : (props.card.next?.id ?? null)
    : props.launch
  return (
    <AddToCart
      course={course}
      launch={launch}
      label={(props.recorded ? RECORDED : LABELS[action])[props.size === 'sm' ? 'sm' : 'md']}
      variant={props.variant ?? (action === 'sale' || props.size === 'lg' ? 'primary' : 'outline')}
      size={props.size}
      block={props.block}
      checkout={props.checkout}
    />
  )
}
