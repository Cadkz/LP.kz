import { CircleCheck, FileText } from 'lucide-react'
import type { CartMethod } from '@/domain/cartOrder.mjs'
import { invoiceTime } from '@/domain/invoiceTime.mjs'
import { formatKzt } from '@/lib/format'
import { parsePayPath } from '@/lib/halykPay'
import { ButtonLink } from '../Button/Button'
import { HalykPayButton } from '../HalykPayButton/HalykPayButton'
import { TrackEvent } from '../TrackEvent/TrackEvent'
import styles from './CartDone.module.css'

/** Ответ сервера на оформленный заказ. */
export type CartDoneResult = {
  number: string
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

/** Передан ли заказ менеджеру — только правда (как у заявок). */
function crmText({ crm, mode }: CartDoneResult) {
  if (crm === 'sent') return 'Передали менеджеру — он свяжется с вами в рабочее время.'
  if (crm === 'queued') return 'Менеджер получит заказ в ближайшие минуты и свяжется с вами.'
  return mode === 'demo'
    ? 'Это тестовая копия сайта: заказ сохранён, но менеджерам пока не передаётся.'
    : 'Заказ сохранён, менеджер увидит его в рабочее время и свяжется с вами.'
}

/** Что дальше. at — когда придёт счёт Kaspi: «сегодня до 18:00». */
const next = (at: string): Record<CartMethod, string> => ({
  invoice:
    'Место в группе закрепим, когда поступит оплата. После неё попросим ФИО, телефон и почту сотрудников.',
  kaspi: `Счёт в Kaspi.kz придёт на ваш номер ${at} — оплатите в приложении.`,
  'kaspi-credit': `Счёт на рассрочку придёт в Kaspi.kz на ваш номер ${at}.`,
  card: 'Менеджер пришлёт ссылку на оплату картой (страница Halyk Bank).',
  none: 'Платить сейчас ничего не нужно. Когда откроется запись на курс из резерва, мы напишем.',
})

/** Итог оформления: номер, суммы, что дальше, счёт PDF для организации. */
export function CartDone({ result, hours }: { result: CartDoneResult; hours: string | null }) {
  const pay = result.pay ? parsePayPath(result.pay) : null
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
        <p className={styles.title}>Заказ оформлен</p>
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
          {result.pay
            ? 'Сейчас откроется страница Halyk Bank для оплаты картой. Если не открылась — нажмите кнопку ниже. '
            : ''}
          {result.payment === 'invoice' && !result.invoice
            ? 'Счёт на оплату придёт на почту. '
            : ''}
          {result.pay ? '' : next(invoiceTime(new Date(), hours))[result.payment]}
        </p>
        {pay && (
          <div className={styles.action}>
            <HalykPayButton number={pay.number} payKey={pay.key} amount={result.payNow} />
          </div>
        )}
        {result.mailed && <p>Письмо с заказом отправили на {result.email}.</p>}
        <p className={styles.number}>
          Номер заказа: {result.number}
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
