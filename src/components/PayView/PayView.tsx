import { CircleAlert, CircleCheck, Clock, Phone, ShieldCheck } from 'lucide-react'
import { clientLaunch } from '@/domain/clientLetter.mjs'
import { formatKzt } from '@/lib/format'
import type { Order, Payment } from '../../../payload-types'
import { ButtonLink } from '../Button/Button'
import { HalykPayButton } from '../HalykPayButton/HalykPayButton'
import { PageIntro } from '../PageIntro/PageIntro'
import { PageShell } from '../PageShell/PageShell'
import { CardLogos } from '../PayMarks/PayMarks'
import { TrackEvent } from '../TrackEvent/TrackEvent'
import styles from './PayView.module.css'

type Props = {
  order: Order
  payKey: string
  /** Вернулся со страницы банка: ok — «успешно», fail — «не прошла» (по словам браузера). */
  back: 'ok' | 'fail' | null
  lastState: Payment['state'] | null
  /** Сколько можно заплатить картой сейчас; 0 — нельзя. */
  due: number
  /** Оплата картой на сайте включена. */
  online: boolean
  test: boolean
  phone: { label: string; href: string } | null
  /** Организация оплатила и ещё не вписала сотрудников — адрес формы. */
  people: string | null
}

/** Курсы заказа с датами: за которые платят сейчас, иначе все. */
function payCourses(order: Order) {
  const items = order.items ?? []
  const now = items.filter((item) => item.path === 'pay' && (item.due ?? 0) > 0)
  if (!items.length) return [{ title: order.courseTitle ?? 'Курс', when: order.launchText }]
  return (now.length ? now : items).map((item) => ({
    title: item.courseTitle,
    when: item.launchText,
  }))
}

/** Заголовок — что произошло для ученика; номер заказа ему ни о чём не говорит (23.12.2026). */
function heading(state: ReturnType<typeof status>, courses: number, company: boolean) {
  if (state === 'paid') return company ? 'Места закреплены' : 'Вы записаны'
  if (state === 'part') return 'Место забронировано'
  return courses > 1 ? 'Оплата курсов' : 'Оплата курса'
}

/** Что сказать о платеже — только то, что подтвердил банк. `part` — внесена бронь, есть остаток. */
function status(order: Order, back: Props['back'], lastState: Props['lastState']) {
  if (order.moneyState === 'closed') return 'closed'
  if (order.moneyState === 'paid') return 'paid'
  if (order.paymentState === 'mismatch' || lastState === 'mismatch') return 'mismatch'
  if (back === 'ok' && lastState === 'new') return 'waiting'
  if (back === 'fail' && lastState !== 'paid') return 'failed'
  if ((order.received ?? 0) > 0) return 'part'
  return lastState === 'failed' ? 'failed' : 'unpaid'
}

/** Страница оплаты заказа: что оплачивается, состояние платежа, кнопка на страницу Halyk Bank. */
export function PayView(props: Props) {
  const { order, payKey, back, lastState, due, online, test, phone, people } = props
  const state = status(order, back, lastState)
  const part = (order.received ?? 0) > 0
  const received = state === 'paid' || state === 'part'
  const amount = due || (order.payNow ?? 0)
  const courses = payCourses(order)
  const first = courses[0]
  return (
    <PageShell>
      <PageIntro
        title={heading(state, courses.length, order.buyer.type === 'company')}
        lead={courses.map((course) => course.title).join(' · ')}
        meta={first && courses.length === 1 && first.when ? clientLaunch(first.when) : null}
      />
      <div className={styles.view}>
        {order.paymentState === 'paid' && received && (
          <TrackEvent
            id={order.number}
            event="purchase"
            value={order.paidAmount ?? amount}
            number={order.number}
          />
        )}
        {received && (
          <div className={`${styles.note} ${styles.ok}`} role="status">
            <CircleCheck size={24} strokeWidth={1.75} aria-hidden className={styles.icon} />
            <div>
              <p className={styles.head}>
                Оплачено {formatKzt(order.received || (order.paidAmount ?? amount))}
              </p>
              <p>
                {order.leftToPay ? '' : 'Заказ оплачен полностью. '}
                {order.leftToPay && !due
                  ? `Остаток до старта курса — ${formatKzt(order.leftToPay)}. `
                  : ''}
                {order.buyer.email ? 'Даты и детали отправили на почту.' : ''}
              </p>
              {people && (
                <div className={styles.action}>
                  <ButtonLink href={people}>Вписать сотрудников</ButtonLink>
                </div>
              )}
            </div>
          </div>
        )}
        {state === 'closed' && (
          <div className={styles.note} role="status">
            <CircleAlert size={24} strokeWidth={1.75} aria-hidden className={styles.icon} />
            <p>
              Этот заказ закрыт, оплатить его уже нельзя. Если хотите учиться — оформите новый заказ
              или позвоните нам.
            </p>
          </div>
        )}
        {state === 'mismatch' && (
          <div className={styles.note} role="status">
            <Clock size={24} strokeWidth={1.75} aria-hidden className={styles.icon} />
            <p>Проверяем платёж вместе с банком. Менеджер свяжется с вами в рабочее время.</p>
          </div>
        )}
        {state === 'waiting' && (
          <div className={styles.note} role="status">
            <Clock size={24} strokeWidth={1.75} aria-hidden className={styles.icon} />
            <div>
              <p className={styles.head}>Ждём подтверждение от банка</p>
              <p>Обычно это занимает до минуты. Обновите страницу — статус поменяется сам.</p>
              <div className={styles.action}>
                <ButtonLink href={`?key=${encodeURIComponent(payKey)}&back=ok`} variant="outline">
                  Обновить
                </ButtonLink>
              </div>
            </div>
          </div>
        )}
        {state === 'failed' && (
          <div className={`${styles.note} ${styles.bad}`} role="alert">
            <CircleAlert size={24} strokeWidth={1.75} aria-hidden className={styles.icon} />
            <p>Оплата не прошла, деньги не списаны. Попробуйте ещё раз — можно другой картой.</p>
          </div>
        )}
        {(part ? due > 0 : state !== 'paid') && state !== 'mismatch' && state !== 'closed' && (
          <section className={styles.card}>
            <p className={styles.label}>{part ? 'Остаток к оплате' : 'К оплате сейчас'}</p>
            <p className={styles.amount}>{formatKzt(amount)}</p>
            {due > 0 && online ? (
              <HalykPayButton
                number={order.number}
                payKey={payKey}
                amount={amount}
                label={state === 'failed' ? `Оплатить ещё раз ${formatKzt(amount)}` : undefined}
              />
            ) : (
              <p>Оплата картой на сайте сейчас недоступна — менеджер пришлёт ссылку на оплату.</p>
            )}
            <CardLogos />
            <p className={styles.small}>
              <ShieldCheck size={16} strokeWidth={1.75} aria-hidden />
              Безопасная оплата через Halyk Bank
            </p>
            {test && (
              <p className={styles.test}>
                Тестовый режим банка: деньги не списываются. Тестовая карта 4405 6397 0401 5096,
                срок 01/27, CVC 321.
              </p>
            )}
          </section>
        )}
        {phone && (
          <p className={styles.small}>
            <Phone size={16} strokeWidth={1.75} aria-hidden />
            Вопросы по оплате: <a href={phone.href}>{phone.label}</a>
          </p>
        )}
        <p className={styles.small}>Номер заказа: {order.number}</p>
      </div>
    </PageShell>
  )
}
