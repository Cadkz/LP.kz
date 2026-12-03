import { ORDER_SEATS_MAX } from '@/domain/order.mjs'
import { FORMAT_LABELS, getCourse, type LaunchItem } from './catalog'

/** «Онлайн в Zoom» → «онлайн в Zoom». */
const lowerFirst = (text: string) => `${text.charAt(0).toLowerCase()}${text.slice(1)}`

/** Запуск для выбора на странице заказа: даты, формат, цена за слушателя, мест в группе. */
export type OrderLaunch = {
  id: number
  period: string
  format: LaunchItem['format']
  /** «онлайн в Zoom» — для подписи (в браузер не тянем каталог). */
  formatText: string
  code: string | null
  price: number
  seatsMax: number
}

/**
 * Что показать на странице оформления заказа: курс и его запуски, открытые к записи и с ценой.
 * Если таких нет (статус сменился, цену не указали) — куда отправить человека: на заявку того
 * вида, что кнопка курса сейчас. «Записаться» без цены — заявка «Запись на курс», менеджер
 * назовёт цену сам.
 */
export async function getOrderContext(slug: string, launchId: number | null) {
  const data = await getCourse(slug)
  if (!data) return { ok: false, redirect: '/courses' } as const
  const open = data.launches.filter((item) => item.state === 'sale')
  const launches: OrderLaunch[] = open.flatMap((item) =>
    item.price && item.price > 0
      ? [
          {
            id: item.id,
            period: item.period,
            format: item.format,
            formatText: lowerFirst(FORMAT_LABELS[item.format]),
            code: item.code,
            price: item.price,
            seatsMax: Math.min(ORDER_SEATS_MAX, item.seatsMax ?? ORDER_SEATS_MAX),
          },
        ]
      : [],
  )
  if (!launches.length) {
    const kind = open.length
      ? 'signup'
      : { sale: 'signup', reserve: 'reserve', corporate: 'corporate' }[data.card.action]
    const params = new URLSearchParams({ kind, course: data.card.slug })
    if (open[0] && kind === 'signup') params.set('launch', String(open[0].id))
    return { ok: false, redirect: `/request?${params}` } as const
  }
  const chosen = launches.find((item) => item.id === launchId) ?? launches[0]
  return {
    ok: true,
    course: data.card,
    duration: data.doc.duration ?? null,
    launches,
    chosen: chosen?.id ?? 0,
    installment: data.installment ? data.installment.months : null,
  } as const
}
