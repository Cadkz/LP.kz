import type { Contacts } from '@/lib/contacts'
import { ButtonLink } from '../Button/Button'
import { ContactList } from '../ContactList/ContactList'
import { PageIntro } from '../PageIntro/PageIntro'
import { PageShell } from '../PageShell/PageShell'
import styles from './ContactsView.module.css'

/** «Контакты»: телефоны, WhatsApp, почта, адрес из «Контакты и подвал» и ссылка на карту. */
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
    </PageShell>
  )
}
