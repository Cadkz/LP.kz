import { ArrowRight, Clock, Mail, MapPin, Phone, Smartphone } from 'lucide-react'
import Link from 'next/link'
import type { Contacts } from '@/lib/contacts'
import { ButtonLink } from '../Button/Button'
import { TelegramIcon, WhatsappIcon } from '../icons/icons'
import { mapLinks, OfficeMap } from '../OfficeMap/OfficeMap'
import { PageIntro } from '../PageIntro/PageIntro'
import { PageShell } from '../PageShell/PageShell'
import { RequestForm } from '../RequestForm/RequestForm'
import styles from './ContactsView.module.css'

/** Телефоны и почта текстом, а не кнопками: их переписывают и копируют. */
function Channels({ contacts }: { contacts: Contacts }) {
  // Мобильный первым: до него дозваниваются (владелец 07.12.2026).
  const phones = [...contacts.phones].sort((a, b) => Number(b.mobile) - Number(a.mobile))
  return (
    <section className={styles.card}>
      <h2 className={styles.title}>Связаться</h2>
      {phones.map((phone) => {
        const Icon = phone.mobile ? Smartphone : Phone
        return (
          <a key={phone.href} href={phone.href} className={styles.contact}>
            <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
            <span className={styles.value}>{phone.label}</span>
            <span className={styles.note}>{phone.mobile ? 'мобильный' : 'городской'}</span>
          </a>
        )
      })}
      {contacts.telegramHref && (
        <a href={contacts.telegramHref} className={styles.contact} target="_blank" rel="noreferrer">
          <TelegramIcon size={16} />
          <span className={styles.value}>Написать в Telegram</span>
        </a>
      )}
      {contacts.email && (
        <a href={`mailto:${contacts.email}`} className={styles.contact}>
          <Mail size={16} strokeWidth={1.75} aria-hidden="true" />
          <span className={styles.value}>{contacts.email}</span>
        </a>
      )}
      {contacts.whatsappHref && (
        <div className={styles.write}>
          <ButtonLink href={contacts.whatsappHref} variant="outline" external>
            <WhatsappIcon size={20} />
            Написать в WhatsApp
          </ButtonLink>
        </div>
      )}
    </section>
  )
}

/** Адрес, часы и ссылки на 2ГИС и Google Карты. */
function Office({ contacts }: { contacts: Contacts }) {
  const links = contacts.address ? mapLinks(contacts.address, contacts.mapUrl) : null
  return (
    <section className={styles.card}>
      <h2 className={styles.title}>Учебный центр</h2>
      {contacts.address ? (
        <p className={styles.line}>
          <MapPin size={16} strokeWidth={1.75} aria-hidden="true" />
          <span className={styles.address}>{contacts.address}</span>
        </p>
      ) : (
        <p className={styles.muted}>Адрес уточняйте у менеджера.</p>
      )}
      {contacts.hours && (
        <p className={styles.line}>
          <Clock size={16} strokeWidth={1.75} aria-hidden="true" />
          {contacts.hours}
        </p>
      )}
      {links && (
        <div className={styles.links}>
          <a href={links.twoGis} className={styles.more} target="_blank" rel="noopener">
            Открыть в 2ГИС
            <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
          </a>
          <a href={links.google} className={styles.more} target="_blank" rel="noopener">
            Открыть в Google Картах
            <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
          </a>
        </div>
      )}
    </section>
  )
}

/**
 * «Контакты» — как на cad.kz (владелец 07.12.2026): три карточки (связаться, учебный центр,
 * для бухгалтерии), под ними карта на всю ширину, ниже — форма вопроса (лид в Битрикс24). Тёмный
 * экран с крупным номером пробовали 18.12.2026 — владелец вернул карточки.
 * Всё из «Контакты и подвал».
 */
export function ContactsView({ contacts }: { contacts: Contacts }) {
  return (
    <PageShell>
      <PageIntro
        title="Контакты"
        lead="Позвоните или напишите — поможем выбрать курс, подскажем ближайшую дату и условия обучения."
      />
      <div className={styles.cards}>
        <Channels contacts={contacts} />
        <Office contacts={contacts} />
        <section className={styles.card}>
          <h2 className={styles.title}>Для бухгалтерии</h2>
          <p className={styles.muted}>
            Счёт и договор на обучение сотрудников, документы для госзакупок — по запросу у
            менеджера.
          </p>
          <div className={styles.links}>
            <Link href="/about/requisites" className={styles.more}>
              Реквизиты
              <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </Link>
            <Link href="/about/oferta" className={styles.more}>
              Договор-оферта
              <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
      {contacts.address && (
        <div className={styles.map}>
          <OfficeMap
            address={contacts.address}
            title={`Учебный центр «Лайн-Практик» на карте: ${contacts.address}`}
          />
        </div>
      )}
      <section className={styles.ask} aria-labelledby="ask">
        <div className={styles.about}>
          <h2 id="ask">Задать вопрос</h2>
          <p className={styles.lead}>Ответим в рабочее время по телефону или на почту.</p>
        </div>
        <div className={styles.form}>
          <RequestForm kind="question" course={null} launches={[]} launch={null} page="/contacts" />
        </div>
      </section>
    </PageShell>
  )
}
