import { Clock, Mail, MapPin, Phone } from 'lucide-react'
import type { Contacts } from '@/lib/contacts'
import { ButtonLink } from '../Button/Button'
import { TelegramIcon, WhatsappIcon } from '../icons/icons'
import { mapLinks, OfficeMap } from '../OfficeMap/OfficeMap'
import { PageShell } from '../PageShell/PageShell'
import { RequestForm } from '../RequestForm/RequestForm'
import styles from './ContactsView.module.css'

/** Крупный номер, кнопки мессенджеров, ниже — городской и почта текстом: их переписывают. */
function Channels({ contacts }: { contacts: Contacts }) {
  // Главный — мобильный: до него дозваниваются (владелец 07.12.2026).
  const main = contacts.callPhone
  const others = contacts.phones.filter((phone) => phone.href !== main?.href)
  return (
    <div className={styles.channels}>
      {main && (
        <a href={main.href} className={styles.phone}>
          {main.label}
        </a>
      )}
      <div className={styles.buttons}>
        {contacts.whatsappHref && (
          <ButtonLink href={contacts.whatsappHref} variant="light">
            <WhatsappIcon size={20} />
            Написать в WhatsApp
          </ButtonLink>
        )}
        {contacts.telegramHref && (
          <ButtonLink href={contacts.telegramHref} variant="ghostDark">
            <TelegramIcon size={20} />
            Telegram
          </ButtonLink>
        )}
      </div>
      <ul className={styles.lines}>
        {others.map((phone) => (
          <li key={phone.href}>
            <a href={phone.href} className={styles.line}>
              <Phone size={20} strokeWidth={1.75} aria-hidden="true" />
              {phone.label}
              <span className={styles.note}>{phone.mobile ? 'мобильный' : 'городской'}</span>
            </a>
          </li>
        ))}
        {contacts.email && (
          <li>
            <a href={`mailto:${contacts.email}`} className={styles.line}>
              <Mail size={20} strokeWidth={1.75} aria-hidden="true" />
              {contacts.email}
            </a>
          </li>
        )}
        {contacts.hours && (
          <li className={styles.line}>
            <Clock size={20} strokeWidth={1.75} aria-hidden="true" />
            {contacts.hours}
          </li>
        )}
      </ul>
    </div>
  )
}

/** Карта, под ней адрес и маршрут. */
function Office({ address, mapUrl }: { address: string; mapUrl: string | null }) {
  const links = mapLinks(address, mapUrl)
  return (
    <div className={styles.office}>
      <div className={styles.map}>
        <OfficeMap address={address} title={`Учебный центр «Лайн-Практик» на карте: ${address}`} />
      </div>
      <div className={styles.place}>
        <p className={styles.address}>
          <MapPin size={20} strokeWidth={1.75} aria-hidden="true" />
          <span>{address}</span>
        </p>
        <div className={styles.buttons}>
          <ButtonLink href={links.twoGis} variant="ghostDark">
            2ГИС
          </ButtonLink>
          <ButtonLink href={links.google} variant="ghostDark">
            Google Карты
          </ButtonLink>
        </div>
      </div>
    </div>
  )
}

/**
 * «Контакты» (18.12.2026): тёмный первый экран — номер крупно, мессенджеры и карта с адресом; ниже
 * строками «название слева — содержимое справа» форма вопроса (лид в Битрикс24) и документы для
 * бухгалтерии. Всё из «Контакты и подвал».
 */
export function ContactsView({ contacts }: { contacts: Contacts }) {
  return (
    <PageShell band>
      <header className={styles.hero}>
        <div className={styles.intro}>
          <h1 className={styles.title}>Контакты</h1>
          <p className={styles.lead}>
            Поможем выбрать курс, подскажем ближайшую дату и условия обучения.
          </p>
          <Channels contacts={contacts} />
        </div>
        {contacts.address && <Office address={contacts.address} mapUrl={contacts.mapUrl} />}
      </header>
      <section className={styles.row} aria-labelledby="ask">
        <div className={styles.about}>
          <h2 id="ask" className={styles.heading}>
            Задать вопрос
          </h2>
          <p className={styles.text}>Ответим в рабочее время по телефону или на почту.</p>
        </div>
        <div className={styles.form}>
          <RequestForm kind="question" course={null} launches={[]} launch={null} page="/contacts" />
        </div>
      </section>
      <section className={styles.row} aria-labelledby="papers">
        <h2 id="papers" className={styles.heading}>
          Для бухгалтерии
        </h2>
        <div className={styles.papers}>
          <p className={styles.text}>
            Счёт и договор на обучение сотрудников, документы для госзакупок — по запросу у
            менеджера.
          </p>
          <div className={styles.buttons}>
            <ButtonLink href="/about/requisites" variant="outline">
              Реквизиты
            </ButtonLink>
            <ButtonLink href="/about/oferta" variant="outline">
              Договор-оферта
            </ButtonLink>
          </div>
        </div>
      </section>
    </PageShell>
  )
}
