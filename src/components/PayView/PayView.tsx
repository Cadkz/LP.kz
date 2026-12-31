import { CircleAlert, CircleCheck, Clock, Phone, ShieldCheck } from 'lucide-react'
import { clientLaunch } from '@/domain/clientLetter.mjs'
import { formatKzt } from '@/lib/format'
import type { Order, Payment } from '../../../payload-types'
import { ButtonLink } from '../Button/Button'
import { HalykPayButton } from '../HalykPayButton/HalykPayButton'
import { PageIntro } from '../PageIntro/PageIntro'
import { PageShell } from '../PageShell/PageShell'
import { PayByKaspi } from '../PayByKaspi/PayByKaspi'
import { CardLogos } from '../PayMarks/PayMarks'
import { PayNext, type PayNextInfo } from '../PayNext/PayNext'
import { PayWaiting, type PayWaitingInfo } from '../PayWaiting/PayWaiting'
import { RefundTerms } from '../RefundTerms/RefundTerms'
import { TrackEvent } from '../TrackEvent/TrackEvent'
import styles from './PayView.module.css'

type Props = {
  order: Order
  payKey: string
  /** Вернулся со страницы банка: ok — «успешно», fail — «не прошла» (по словам браузера). */
  back: 'ok' | 'fail' | null
  lastState: Payment['state'] | null
  /** Банк только что отказал или промолчал до страницы оплаты: карта сейчас не работает. */
  refused: boolean
  /** Сколько можно заплатить картой сейчас; 0 — нельзя. */
  due: number
  /** Группу отменили: брать деньги не за что. */
  gone: boolean
  /** Оплата картой на сайте включена. */
  online: boolean
  test: boolean
  phone: { label: string; href: string } | null
  /** Организация оплатила и ещё не вписала сотрудников — адрес формы. */
  people: string | null
  /** Последний день доплаты: «10 января 2027». */
  until: string | null
  /** Когда придёт счёт в Kaspi.kz, если попросить сейчас; null — здесь его не просят. */
  kaspiAt: string | null
  /** Заказ ждёт не карту (счёт, звонок) или это заявка — чего ждать. */
  waiting: PayWaitingInfo | null
  /** Деньги пришли — что дальше; иначе null. */
  next: PayNextInfo | null
  /** Что вернём, если человек передумает; нечего сказать — пусто. */
  refund: string[]
}

/** Курсы заказа с датами: за которые платят сейчас, иначе все. */
function payCourses(order: Order) {
  const items = (order.items ?? []).filter((item) => !item.refusedAt)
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
  if (state === 'gone') return 'Группа отменена'
  if (state === 'refunded') return 'Деньги вернули'
  if (state === 'application') return 'Ваша заявка'
  if (state === 'other') return 'Ваш заказ'
  return courses > 1 ? 'Оплата курсов' : 'Оплата курса'
}

/** Что сказать о платеже — только то, что подтвердил банк. `part` — внесена бронь, есть остаток. */
function status(
  order: Order,
  props: Pick<Props, 'back' | 'lastState' | 'refused' | 'gone' | 'waiting'>,
) {
  const { back, lastState, refused, gone, waiting } = props
  if (order.moneyState === 'closed') return 'closed'
  if (order.moneyState === 'refunded') return 'refunded'
  if (gone) return 'gone'
  if (order.moneyState === 'paid') return 'paid'
  if (order.paymentState === 'mismatch' || lastState === 'mismatch') return 'mismatch'
  if (waiting) return waiting.kind === 'application' ? 'application' : 'other'
  if (refused) return 'refused'
  if (back === 'ok' && lastState === 'new') return 'waiting'
  if (back === 'fail' && lastState !== 'paid') return 'failed'
  if ((order.received ?? 0) > 0) return 'part'
  return lastState === 'failed' ? 'failed' : 'unpaid'
}

/** Платить картой здесь уже (или пока) нельзя. */
const NO_CARD = new Set<ReturnType<typeof status>>([
  'mismatch',
  'closed',
  'other',
  'application',
  'refunded',
  'gone',
])

/** Страница оплаты заказа: что оплачивается, состояние платежа, кнопка на страницу Halyk Bank. */
export function PayView(props: Props) {
  const { order, payKey, due, online, test, phone, people } = props
  const { until, kaspiAt, waiting, next, refund } = props
  const state = status(order, props)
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
        {(state === 'other' || state === 'application') && waiting && <PayWaiting info={waiting} />}
        {state === 'closed' && (
          <div className={styles.note} role="status">
            <CircleAlert size={24} strokeWidth={1.75} aria-hidden className={styles.icon} />
            <p>
              Этот заказ закрыт, оплатить его уже нельзя. Если хотите учиться — оформите новый заказ
              или позвоните нам.
            </p>
          </div>
        )}
        {(state === 'refunded' || state === 'gone') && (
          <div className={styles.note} role="status">
            <CircleAlert size={24} strokeWidth={1.75} aria-hidden className={styles.icon} />
            <p>
              {state === 'gone'
                ? `Эта группа не состоится, платить за неё не нужно. Менеджер предложит другую группу${part ? ' или вернёт деньги — как вам удобнее' : ''}.`
                : 'Деньги по этому заказу вернули. Хотите учиться — позвоните нам или оформите новый заказ.'}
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
              <p>
                Обычно это занимает до минуты. Потом нажмите «Обновить» — здесь появится результат.
              </p>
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
        {state === 'refused' && (
          <div className={`${styles.note} ${styles.bad}`} role="alert">
            <CircleAlert size={24} strokeWidth={1.75} aria-hidden className={styles.icon} />
            <div>
              <p className={styles.head}>Оплата картой временно не работает</p>
              <p>
                Банк сейчас не принимает оплату на сайте. Дело не в вашей карте. Деньги не списаны,
                заказ сохранён.
                {kaspiAt
                  ? ' Можно оплатить через Kaspi.kz.'
                  : ' Попробуйте позже или позвоните нам — поможем оплатить.'}
              </p>
            </div>
          </div>
        )}
        {(part ? due > 0 : state !== 'paid') && !NO_CARD.has(state) && (
          <section className={styles.card}>
            <p className={styles.label}>
              {part ? `Остаток к оплате${until ? ` — не позже ${until}` : ''}` : 'К оплате сейчас'}
            </p>
            <p className={styles.amount}>{formatKzt(amount)}</p>
            <RefundTerms terms={refund} />
            {state === 'refused' && kaspiAt && (
              <PayByKaspi number={order.number} payKey={payKey} invoiceAt={kaspiAt} main />
            )}
            {due > 0 && online ? (
              <HalykPayButton
                number={order.number}
                payKey={payKey}
                amount={amount}
                label={
                  state === 'refused'
                    ? 'Попробовать картой ещё раз'
                    : state === 'failed'
                      ? `Оплатить ещё раз ${formatKzt(amount)}`
                      : undefined
                }
                quiet={state === 'refused'}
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
            {kaspiAt && state !== 'waiting' && state !== 'refused' && (
              <PayByKaspi number={order.number} payKey={payKey} invoiceAt={kaspiAt} />
            )}
          </section>
        )}
        {next && received && <PayNext info={next} quiet={part && due > 0} />}
        {((received && !(part && due > 0)) || state === 'other') && <RefundTerms terms={refund} />}
        {phone && (
          <p className={styles.small}>
            <Phone size={16} strokeWidth={1.75} aria-hidden />
            {state === 'application' ? 'Вопросы' : 'Вопросы по оплате'}:{' '}
            <a href={phone.href}>{phone.label}</a>
          </p>
        )}
        <p className={styles.small}>
          {state === 'application' ? 'Номер заявки' : 'Номер заказа'}: {order.number}
        </p>
      </div>
    </PageShell>
  )
}
