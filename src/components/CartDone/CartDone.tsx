import { CircleCheck, FileText } from 'lucide-react'
import { type WaitingKind, waitingText } from '@/domain/cart.mjs'
import type { CartMethod } from '@/domain/cartOrder.mjs'
import { IIN_NOTE, invoiceDue } from '@/domain/invoiceTime.mjs'
import { formatKzt } from '@/lib/format'
import { parsePayPath } from '@/lib/halykPay'
import { ButtonLink } from '../Button/Button'
import { HalykPayButton } from '../HalykPayButton/HalykPayButton'
import { TrackEvent } from '../TrackEvent/TrackEvent'
import styles from './CartDone.module.css'

/** Ответ сервера на оформленный заказ или заявку. */
export type CartReply = {
  number: string
  /** Ключ заказа: с ним открывается его страница. */
  key: string
  payNow: number
  total: number
  /** Бонусы после полной оплаты (без рассрочки, решение 08.12). */
  bonus?: number
  payment: CartMethod
  email: string
  crm: 'sent' | 'queued' | 'demo'
  mode: 'demo' | 'live'
  mailed: boolean | null
  invoice: string | null
  /** Ссылка на оплату картой на сайте (/pay/…); нет — оплата не здесь. */
  pay?: string | null
}

/** Итог на странице: ответ сервера и какие курсы ждут без оплаты. */
export type CartDoneResult = CartReply & {
  waiting: WaitingKind[]
  /** Когда оформили: от этого времени считается срок счёта Kaspi. */
  placedAt: string
}

/** Ни за один курс не платят: это заявка, а не заказ (аудит 28.12.2026, № 4). */
export const isApplication = (result: CartDoneResult) => result.payment === 'none'

/** Передан ли заказ менеджеру — только правда (как у заявок). */
function crmText(result: CartDoneResult) {
  const { crm, mode } = result
  if (isApplication(result)) {
    if (crm === 'sent') return 'Заявка уже у менеджера.'
    if (crm === 'queued') return 'Менеджер получит заявку в ближайшие минуты.'
    return mode === 'demo'
      ? 'Это тестовая копия сайта: заявка сохранена, но менеджерам пока не передаётся.'
      : 'Заявка сохранена, менеджер увидит её в рабочее время.'
  }
  if (crm === 'sent') return 'Передали менеджеру — он свяжется с вами в рабочее время.'
  if (crm === 'queued') return 'Менеджер получит заказ в ближайшие минуты и свяжется с вами.'
  return mode === 'demo'
    ? 'Это тестовая копия сайта: заказ сохранён, но менеджерам пока не передаётся.'
    : 'Заказ сохранён, менеджер увидит его в рабочее время и свяжется с вами.'
}

/** Что дальше. Счёт Kaspi — день и час от времени заказа: «сегодня до 18:00». */
const next = ({ at, late }: ReturnType<typeof invoiceDue>): Record<CartMethod, string> => ({
  invoice:
    'Место в группе закрепим, когда поступит оплата. После неё попросим ФИО, телефон и почту сотрудников.',
  kaspi: late
    ? `Счёт в Kaspi.kz должен был прийти на ваш номер ${at}. Счёта нет — позвоните нам.`
    : `Счёт в Kaspi.kz придёт на ваш номер ${at} — оплатите в приложении. ${IIN_NOTE}`,
  'kaspi-credit': late
    ? `Счёт на рассрочку должен был прийти в Kaspi.kz на ваш номер ${at}. Счёта нет — позвоните нам.`
    : `Счёт на рассрочку придёт в Kaspi.kz на ваш номер ${at}. ${IIN_NOTE}`,
  card: 'Менеджер пришлёт ссылку на оплату картой (страница Halyk Bank).',
  none: 'Платить сейчас ничего не нужно.',
})

/** «Менеджер…» после двоеточия — со строчной. */
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

type Props = {
  result: CartDoneResult
  hours: string | null
  /** Страницу обновили или вернулись от банка: сам сайт на оплату уже не уводит. */
  again: boolean
}

/** Итог оформления: номер, суммы, что дальше, счёт PDF для организации. */
export function CartDone({ result, hours, again }: Props) {
  const pay = result.pay ? parsePayPath(result.pay) : null
  const application = isApplication(result)
  return (
    <div className={styles.done} role="status">
      <TrackEvent
        id={result.number}
        event={result.total > 0 ? 'place_order' : 'generate_lead'}
        value={result.total || undefined}
        number={result.number}
      />
      <CircleCheck size={24} strokeWidth={1.75} className={styles.icon} aria-hidden />
      <div className={styles.text}>
        <p className={styles.title}>
          {application ? 'Спасибо! Заявка у нас' : 'Спасибо! Заказ у нас'}
        </p>
        {result.total > 0 && (
          <p>
            Всего по заказу: {formatKzt(result.total)}
            {result.payNow > 0 && result.payNow !== result.total
              ? `, оплатить сейчас — ${formatKzt(result.payNow)}`
              : ''}
            .
          </p>
        )}
        {result.bonus ? (
          <p>
            После полной оплаты начислим {formatKzt(result.bonus)} бонусами — ими можно оплатить
            следующие курсы.
          </p>
        ) : null}
        <p>{crmText(result)}</p>
        <p>
          {result.pay &&
            (again
              ? 'Оплатить картой можно по кнопке ниже — откроется страница Halyk Bank. '
              : 'Сейчас откроется страница Halyk Bank для оплаты картой. Если не открылась — нажмите кнопку ниже. ')}
          {result.payment === 'invoice' && !result.invoice
            ? 'Счёт на оплату придёт на почту. '
            : ''}
          {result.pay ? '' : next(invoiceDue(new Date(result.placedAt), hours))[result.payment]}
          {application && ` ${waitingText(result.waiting)}`}
        </p>
        {!application && result.waiting.length > 0 && (
          <p>Курсы без оплаты: {lower(waitingText(result.waiting))}</p>
        )}
        {pay && (
          <div className={styles.action}>
            <HalykPayButton number={pay.number} payKey={pay.key} amount={result.payNow} />
          </div>
        )}
        {result.mailed && (
          <p>
            Письмо с {application ? 'заявкой' : 'заказом'} отправили на {result.email}.
          </p>
        )}
        <p className={styles.number}>
          {application ? 'Номер заявки' : 'Номер заказа'}: {result.number}
          {result.email ? '' : '. Почту вы не указали — запишите его.'}
        </p>
        {result.invoice && (
          <div className={styles.action}>
            <ButtonLink href={result.invoice} external>
              <FileText size={20} strokeWidth={1.75} aria-hidden />
              Скачать счёт на оплату (PDF)
            </ButtonLink>
          </div>
        )}
        <div className={styles.action}>
          <ButtonLink href="/courses" variant="outline">
            Вернуться в каталог
          </ButtonLink>
        </div>
      </div>
    </div>
  )
}
