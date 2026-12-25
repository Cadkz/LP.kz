import type { PeopleCourse } from '@/lib/orderPeople'
import { PageIntro } from '../PageIntro/PageIntro'
import { PageShell } from '../PageShell/PageShell'
import { PeopleForm } from '../PeopleForm/PeopleForm'
import styles from './PeopleView.module.css'

type Props = {
  number: string
  orderKey: string
  company: string
  /** Оплата пришла: до неё сотрудников не спрашиваем. */
  paid: boolean
  courses: PeopleCourse[]
  phone: { label: string; href: string } | null
}

/** «Кто будет учиться»: организация вписывает сотрудников после оплаты (аудит 25.12.2026, № 33). */
export function PeopleView({ number, orderKey, company, paid, courses, phone }: Props) {
  const left = courses.reduce((sum, course) => sum + course.free, 0)
  return (
    <PageShell>
      <PageIntro
        title="Кто будет учиться"
        lead={
          !paid
            ? 'Страница откроется, когда поступит оплата по счёту. Ссылку пришлём ещё раз в письме.'
            : left > 0
              ? 'Впишите сотрудников: на почту каждого придут ссылки на занятия, ФИО будет в сертификате.'
              : 'Все сотрудники вписаны. Накануне старта пришлём каждому напоминание.'
        }
        meta={company || null}
      />
      {paid && <PeopleForm number={number} orderKey={orderKey} courses={courses} />}
      <p className={styles.help}>
        {phone && (
          <>
            Нужно заменить сотрудника или есть вопрос — позвоните:{' '}
            <a href={phone.href}>{phone.label}</a>.{' '}
          </>
        )}
        Номер заказа: {number}
      </p>
    </PageShell>
  )
}
