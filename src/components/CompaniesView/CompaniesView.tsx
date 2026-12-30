import { KeyRound } from 'lucide-react'
import type { CompaniesPage } from '@/lib/companies'
import type { Contacts } from '@/lib/contacts'
import type { ProgramLink } from '@/lib/searchHints'
import { ButtonLink } from '../Button/Button'
import { CenterDocuments } from '../CenterDocuments/CenterDocuments'
import { Clients } from '../Clients/Clients'
import { CompanyPrice } from '../CompanyPrice/CompanyPrice'
import { CourseFaq } from '../CourseFaq/CourseFaq'
import { CourseSteps } from '../CourseSteps/CourseSteps'
import { TeamScene } from '../graphics/TeamScene'
import { HomePrograms } from '../HomePrograms/HomePrograms'
import { PageIntro } from '../PageIntro/PageIntro'
import { PageShell } from '../PageShell/PageShell'
import { RequestContacts } from '../RequestContacts/RequestContacts'
import { RequestForm } from '../RequestForm/RequestForm'
import styles from './CompaniesView.module.css'

type Props = {
  page: CompaniesPage
  programs: ProgramLink[]
  /** Сколько курсов в каталоге — для плитки «Все курсы». */
  courses: number
  seatFrom: number | null
  contacts: Contacts
}

/**
 * «Компаниям» (аудит 25.12.2026, № 35): что предлагаем и довод о лицензиях → что получает компания →
 * программы → как проходит и сколько стоит → документы → вопросы → заявка. Форма — внизу, кнопка
 * первого экрана ведёт к ней.
 */
export function CompaniesView({ page, programs, courses, seatFrom, contacts }: Props) {
  return (
    <PageShell>
      <div className={styles.hero}>
        <PageIntro
          title={page.title}
          lead={page.lead}
          actions={
            <>
              <ButtonLink href="#request">Оставить заявку</ButtonLink>
              {contacts.whatsappHref && (
                <ButtonLink href={contacts.whatsappHref} variant="outline" external>
                  Написать в WhatsApp
                </ButtonLink>
              )}
            </>
          }
        />
        <div className={styles.scene}>
          <TeamScene />
        </div>
      </div>
      <aside className={styles.licence} aria-label="Лицензии на программы">
        <KeyRound size={24} strokeWidth={1.75} aria-hidden="true" />
        <p className={styles.licenceTitle}>{page.licence.title}</p>
        <p className={styles.licenceText}>{page.licence.text}</p>
      </aside>

      <section className={styles.block} aria-labelledby="company-benefits">
        <h2 id="company-benefits" className={styles.title}>
          Что получает компания
        </h2>
        <ul className={styles.benefits}>
          {page.benefits.map((item) => (
            <li key={item.title} className={styles.benefit}>
              <h3 className={styles.name}>{item.title}</h3>
              <p className={styles.text}>{item.text}</p>
            </li>
          ))}
        </ul>
      </section>

      {programs.length > 0 && (
        <section className={styles.block} aria-labelledby="company-programs">
          <h2 id="company-programs" className={styles.title}>
            Каким программам учим
          </h2>
          <HomePrograms programs={programs} total={courses} />
        </section>
      )}

      <div className={`${styles.block} ${styles.pair}`}>
        <CourseSteps steps={page.steps} />
        <CompanyPrice seatFrom={seatFrom} />
      </div>

      {page.clients.length > 0 && (
        <section id="clients" className={styles.block} aria-labelledby="company-clients">
          <h2 id="company-clients" className={styles.title}>
            У нас учились
          </h2>
          <Clients clients={page.clients} />
        </section>
      )}

      <CenterDocuments />

      <div className={styles.block}>
        <CourseFaq items={page.faq} />
      </div>

      <section
        id="request"
        className={`${styles.block} ${styles.request}`}
        aria-labelledby="company-request"
      >
        <div className={styles.about}>
          <h2 id="company-request" className={styles.title}>
            Заявка на обучение
          </h2>
          <p className={styles.text}>
            Напишите, кого и чему учить. Менеджер свяжется в рабочее время.
          </p>
          <RequestContacts phone={contacts.callPhone} whatsapp={contacts.whatsappHref} />
        </div>
        <div className={styles.form}>
          <RequestForm
            kind="corporate"
            course={null}
            launches={[]}
            launch={null}
            page="/companies"
          />
        </div>
      </section>
    </PageShell>
  )
}
