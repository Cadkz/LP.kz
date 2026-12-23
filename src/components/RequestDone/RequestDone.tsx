import { CircleCheck } from 'lucide-react'
import styles from './RequestDone.module.css'

export type RequestResult = {
  number: string
  crm: 'sent' | 'queued' | 'demo'
  mode: 'demo' | 'live'
  subscribed: boolean
  email: string
}

/**
 * Что дальше — только правда: «передали менеджеру», только если заявка правда ушла в Битрикс24;
 * в очереди — «получит в ближайшие минуты»; Битрикс24 не подключён — так и пишем.
 */
function crmText({ crm, mode }: RequestResult) {
  if (crm === 'sent') return 'Передали менеджеру — он свяжется с вами в рабочее время.'
  if (crm === 'queued') return 'Менеджер получит заявку в ближайшие минуты и свяжется с вами.'
  return mode === 'demo'
    ? 'Это тестовая копия сайта: заявка сохранена, но менеджерам пока не передаётся.'
    : 'Заявка сохранена, менеджер увидит её в рабочее время и свяжется с вами.'
}

/** Итог отправки формы заявки. */
export function RequestDone({ result }: { result: RequestResult }) {
  return (
    <div className={styles.done} role="status">
      <CircleCheck size={24} strokeWidth={1.75} className={styles.icon} aria-hidden />
      <div className={styles.text}>
        <p className={styles.title}>Заявка принята</p>
        <p>{crmText(result)}</p>
        {result.subscribed && <p>Когда откроется запись, пришлём письмо на {result.email}.</p>}
        <p className={styles.number}>Номер заявки: {result.number}</p>
      </div>
    </div>
  )
}
