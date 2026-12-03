import { CircleCheck, FileText } from 'lucide-react'
import { formatKzt } from '@/lib/format'
import type { OrderDoneResult } from '@/lib/useOrderSubmit'
import { ButtonLink } from '../Button/Button'
import styles from './OrderDone.module.css'

/** Передан ли заказ менеджеру — только правда (как у заявок). */
function crmText({ crm, mode }: OrderDoneResult) {
  if (crm === 'sent') return 'Передали менеджеру — он свяжется с вами в рабочее время.'
  if (crm === 'queued') return 'Менеджер получит заказ в ближайшие минуты и свяжется с вами.'
  return mode === 'demo'
    ? 'Это тестовая копия сайта: заказ сохранён, но менеджерам пока не передаётся.'
    : 'Заказ сохранён, менеджер увидит его в рабочее время и свяжется с вами.'
}

const NEXT: Record<OrderDoneResult['payment'], string> = {
  invoice: 'Место в группе закрепляется после поступления оплаты по счёту.',
  kaspi: 'Менеджер пришлёт счёт в Kaspi.kz — оплатите в приложении.',
  'kaspi-credit': 'Менеджер пришлёт счёт на рассрочку в Kaspi.kz.',
  card: 'Менеджер пришлёт ссылку на оплату картой.',
}

/** Итог оформления: номер, сумма, что дальше, счёт PDF для организации. */
export function OrderDone({ result }: { result: OrderDoneResult }) {
  return (
    <div className={styles.done} role="status">
      <CircleCheck size={24} strokeWidth={1.75} className={styles.icon} aria-hidden />
      <div className={styles.text}>
        <p className={styles.title}>Заказ {result.number} оформлен</p>
        <p>Сумма: {formatKzt(result.total)}.</p>
        <p>{crmText(result)}</p>
        <p>
          {result.payment === 'invoice' && !result.invoice
            ? 'Счёт на оплату пришлёт менеджер на почту. '
            : ''}
          {NEXT[result.payment]}
        </p>
        {result.mailed && <p>Письмо с заказом отправили на {result.email}.</p>}
        {result.invoice && (
          <div className={styles.action}>
            <ButtonLink href={result.invoice} external>
              <FileText size={20} strokeWidth={1.75} aria-hidden />
              Скачать счёт на оплату (PDF)
            </ButtonLink>
          </div>
        )}
      </div>
    </div>
  )
}
