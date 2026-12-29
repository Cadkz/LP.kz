import { Clock, FileText } from 'lucide-react'
import { formatKzt } from '@/lib/format'
import { ButtonLink } from '../Button/Button'
import styles from '../PayView/PayView.module.css'

/** Заказ ждёт не карту: счёт в Kaspi.kz, счёт организации, звонок менеджера или это заявка. */
export type PayWaitingInfo = {
  kind: 'kaspi' | 'invoice' | 'confirm' | 'application'
  text: string
  /** Сколько к оплате сейчас; 0 — сумму не называем. */
  amount: number
  /** Счёт организации (PDF). */
  invoice: string | null
  /** Счёт в Kaspi попросили вместо карты: картой второй раз не платить. */
  insteadOfCard: boolean
}

const HEADS = {
  kaspi: 'Пришлём счёт в Kaspi.kz',
  invoice: 'Счёт на оплату',
  confirm: 'Оплата после звонка менеджера',
  application: 'Заявка принята',
} satisfies Record<PayWaitingInfo['kind'], string>

/** Прежний заказ по ссылке (аудит 28.12.2026, № 14) и счёт в Kaspi вместо карты (№ 2): чего ждать. */
export function PayWaiting({ info }: { info: PayWaitingInfo }) {
  const { kind, text, amount, invoice, insteadOfCard } = info
  return (
    <div className={styles.note} role="status">
      <Clock size={24} strokeWidth={1.75} aria-hidden className={styles.icon} />
      <div>
        <p className={styles.head}>
          {HEADS[kind]}
          {amount > 0 && `: ${formatKzt(amount)}`}
        </p>
        <p>{text}</p>
        {(kind === 'kaspi' || kind === 'invoice') && (
          <p>
            Место закрепим после оплаты.
            {insteadOfCard &&
              ' Картой этот заказ больше не оплачивайте, чтобы не заплатить дважды.'}
          </p>
        )}
        {invoice && (
          <div className={styles.action}>
            <ButtonLink href={invoice} external>
              <FileText size={20} strokeWidth={1.75} aria-hidden />
              Скачать счёт на оплату (PDF)
            </ButtonLink>
          </div>
        )}
      </div>
    </div>
  )
}
