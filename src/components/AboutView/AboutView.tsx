import type { Contacts } from '@/lib/contacts'
import type { HomeStat } from '@/lib/homePage'
import type { TrainerCardData } from '@/lib/trainers'
import type { Page } from '../../../payload-types'
import { ButtonLink } from '../Button/Button'
import { CenterDocuments } from '../CenterDocuments/CenterDocuments'
import { CenterFormats } from '../CenterFormats/CenterFormats'
import { ClientsLine } from '../Clients/Clients'
import g from '../graphics/Graphic.module.css'
import { HomeTrainers } from '../HomeTrainers/HomeTrainers'
import { mapLinks, OfficeMap } from '../OfficeMap/OfficeMap'
import { PageCta, type PageCtaData } from '../PageCta/PageCta'
import { PageIntro } from '../PageIntro/PageIntro'
import { PageShell } from '../PageShell/PageShell'
import { TextRows } from '../TextRows/TextRows'
import styles from './AboutView.module.css'

type Props = {
  page: Page
  stats: HomeStat[]
  trainers: TrainerCardData[]
  contacts: Contacts
  clients: string[]
  cta: PageCtaData
}

/**
 * «О центре» (18.12.2026): сверху кто мы и цифры, текст из админки строками, тренеры,
 * документы, где находимся. Текст и цифры — админка («Страницы сайта», «Главная страница»), тренеры —
 * те же, что на главной.
 */
export function AboutView({ page, stats, trainers, contacts, clients, cta }: Props) {
  const links = contacts.address ? mapLinks(contacts.address, contacts.mapUrl) : null
  return (
    <PageShell>
      <div className={styles.hero}>
        <PageIntro title={page.title} lead={page.lead} />
        <ul className={styles.stats}>
          {stats.map((stat) => (
            <li key={stat.label} className={`${styles.stat} ${g.node}`}>
              <span className={styles.value}>{stat.value}</span>
              <span className={styles.label}>{stat.label}</span>
            </li>
          ))}
        </ul>
      </div>
      <CenterFormats />
      <div className={styles.text}>
        <TextRows
          markup={page.body}
          after={
            clients.length
              ? { title: 'У нас учились', content: <ClientsLine clients={clients} label={false} /> }
              : null
          }
        />
      </div>
      {trainers.length > 0 && (
        <section className={styles.block} aria-labelledby="about-trainers">
          <div className={styles.head}>
            <h2 id="about-trainers" className={styles.heading}>
              Кто учит
            </h2>
            <ButtonLink href="/trainers" variant="text">
              Все тренеры
            </ButtonLink>
          </div>
          <HomeTrainers trainers={trainers} />
        </section>
      )}
      <CenterDocuments />
      {contacts.address && links && (
        <section className={styles.block} aria-labelledby="about-office">
          <div className={styles.head}>
            <h2 id="about-office" className={styles.heading}>
              Где мы
            </h2>
            <ButtonLink href="/contacts" variant="text">
              Все контакты
            </ButtonLink>
          </div>
          <div className={styles.office}>
            <div className={styles.address}>
              <p className={styles.line}>{contacts.address}</p>
              {contacts.hours && <p className={styles.line}>{contacts.hours}</p>}
              <div className={styles.phones}>
                {contacts.phones.map((phone) => (
                  <a key={phone.href} href={phone.href} className={styles.phone}>
                    {phone.label}
                  </a>
                ))}
                {contacts.whatsappHref && (
                  <a
                    href={contacts.whatsappHref}
                    className={styles.phone}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Написать в WhatsApp
                  </a>
                )}
                {contacts.email && (
                  <a href={`mailto:${contacts.email}`} className={styles.phone}>
                    {contacts.email}
                  </a>
                )}
              </div>
              <div className={styles.links}>
                <ButtonLink href={links.twoGis} variant="outline">
                  Открыть в 2ГИС
                </ButtonLink>
                <ButtonLink href={links.google} variant="outline">
                  Google Карты
                </ButtonLink>
              </div>
            </div>
            <OfficeMap address={contacts.address} title="Учебный центр на карте" />
          </div>
        </section>
      )}
      <PageCta {...cta} />
    </PageShell>
  )
}
