import { getContacts } from '@/lib/contacts'
import { getSearchHints } from '@/lib/searchHints'
import { ButtonLink } from '../Button/Button'
import { CartButton } from '../CartButton/CartButton'
import { ContactList } from '../ContactList/ContactList'
import { Container } from '../Container/Container'
import { HeaderShell } from '../HeaderShell/HeaderShell'
import { WhatsappIcon } from '../icons/icons'
import { Logo } from '../Logo/Logo'
import { MobileMenu } from '../MobileMenu/MobileMenu'
import { NavLinks } from '../NavLinks/NavLinks'
import { SiteSearch } from '../SiteSearch/SiteSearch'
import { ThemeToggle } from '../ThemeToggle/ThemeToggle'
import { TopBar } from '../TopBar/TopBar'
import styles from './SiteHeader.module.css'

/**
 * Общая шапка сайта, ширина — рамка --container. От 960 px: тёмная полоса с контактами
 * и закреплённая строка — логотип, разделы, поиск, тема, WhatsApp, корзина, «Записаться на курс»
 * (от 1200 px; на 960–1199 кнопка не помещается).
 * Уже 960 px: меню, логотип, поиск, тема, WhatsApp, корзина, кнопка (от 640 px); разделы и контакты —
 * в меню.
 */
export async function SiteHeader() {
  const [contacts, hints] = await Promise.all([getContacts(), getSearchHints()])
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
            <SiteSearch hints={hints} />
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
            <CartButton />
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
