import { getContacts } from '@/lib/contacts'
import { ButtonLink } from '../Button/Button'
import { ContactList } from '../ContactList/ContactList'
import { Container } from '../Container/Container'
import { HeaderShell } from '../HeaderShell/HeaderShell'
import { WhatsappIcon } from '../icons/icons'
import { Logo } from '../Logo/Logo'
import { MobileMenu } from '../MobileMenu/MobileMenu'
import { NavLinks } from '../NavLinks/NavLinks'
import { ThemeToggle } from '../ThemeToggle/ThemeToggle'
import { TopBar } from '../TopBar/TopBar'
import styles from './SiteHeader.module.css'

/**
 * Общая шапка сайта, ширина — рамка --container. От 960 px: тёмная полоса с контактами
 * и закреплённая строка — логотип, разделы, тема, WhatsApp, «Записаться на курс».
 * Уже 960 px: меню, логотип, WhatsApp, кнопка (от 640 px); разделы и контакты — в меню.
 */
export async function SiteHeader() {
  const contacts = await getContacts()
  return (
    <>
      <TopBar contacts={contacts} />
      <HeaderShell>
        <Container className={styles.bar}>
          <MobileMenu contacts={<ContactList contacts={contacts} />} />
          <Logo />
          <div className={styles.nav}>
            <NavLinks />
          </div>
          <div className={styles.actions}>
            <ThemeToggle />
            {contacts.whatsappHref && (
              <a
                href={contacts.whatsappHref}
                className={styles.whatsapp}
                target="_blank"
                rel="noreferrer"
                aria-label="Написать в WhatsApp"
              >
                <WhatsappIcon size={24} />
              </a>
            )}
            <span className={styles.cta}>
              <ButtonLink href="/courses" size="sm">
                Записаться на курс
              </ButtonLink>
            </span>
          </div>
        </Container>
      </HeaderShell>
    </>
  )
}
