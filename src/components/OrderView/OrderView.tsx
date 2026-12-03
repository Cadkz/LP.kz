import Link from 'next/link'
import type { CourseCard } from '@/lib/catalog'
import type { OrderLaunch } from '@/lib/orderContext'
import { OrderForm } from '../OrderForm/OrderForm'
import { PageIntro } from '../PageIntro/PageIntro'
import { PageShell } from '../PageShell/PageShell'
import styles from './OrderView.module.css'

type Props = {
  course: CourseCard
  duration: string | null
  launches: OrderLaunch[]
  chosen: number
  installment: number | null
  invoiceReady: boolean
}

/** Страница оформления заказа: слева форма, справа — какой курс покупается. */
export function OrderView({
  course,
  duration,
  launches,
  chosen,
  installment,
  invoiceReady,
}: Props) {
  return (
    <PageShell>
      <PageIntro
        title="Оформление заказа"
        lead="Выберите даты и количество мест, укажите покупателя и слушателей. После оформления менеджер подтвердит места и поможет с оплатой."
      />
      <div className={styles.layout}>
        <div className={styles.main}>
          <OrderForm
            launches={launches}
            chosen={chosen}
            installment={installment}
            invoiceReady={invoiceReady}
            page={`/courses/${course.slug}`}
          />
        </div>
        <aside className={styles.aside} aria-label="Курс">
          <p className={styles.label}>Курс</p>
          <Link href={`/courses/${course.slug}`} className={styles.course}>
            {course.title}
          </Link>
          {duration && <p className={styles.muted}>{duration}</p>}
          {installment && (
            <p className={styles.muted}>Можно в рассрочку Kaspi на {installment} мес.</p>
          )}
          <p className={styles.muted}>
            Вопрос до оплаты?{' '}
            <Link href={`/request?kind=question&course=${course.slug}`}>Задайте его менеджеру</Link>
          </p>
        </aside>
      </div>
    </PageShell>
  )
}
