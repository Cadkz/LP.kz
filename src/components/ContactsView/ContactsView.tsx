import type { Contacts } from '@/lib/contacts'
import { ButtonLink } from '../Button/Button'
import { ContactList } from '../ContactList/ContactList'
import { PageIntro } from '../PageIntro/PageIntro'
import { PageShell } from '../PageShell/PageShell'
import { RequestForm } from '../RequestForm/RequestForm'
import styles from './ContactsView.module.css'

/**
 * «Контакты»: телефоны, WhatsApp, почта, адрес из «Контакты и подвал», ссылка на карту и форма
 * вопроса (лид в Битрикс24).
 */
export function ContactsView({ contacts }: { contacts: Contacts }) {
  return (
    <PageShell>
      <PageIntro
        title="Контакты"
        lead="Поможем выбрать курс, подскажем ближайшую дату и условия обучения."
      />
      <div className={styles.card}>
        <ContactList contacts={contacts} />
        {contacts.mapUrl && (
          <ButtonLink href={contacts.mapUrl} variant="outline" external>
            Открыть на карте
          </ButtonLink>
        )}
      </div>
      <section className={styles.ask} aria-labelledby="ask">
        <h2 id="ask">Задать вопрос</h2>
        <p className={styles.lead}>Ответим в рабочее время по телефону или на почту.</p>
        <RequestForm kind="question" course={null} launches={[]} launch={null} page="/contacts" />
      </section>
    </PageShell>
  )
}
