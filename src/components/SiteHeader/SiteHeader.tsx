import { cabinetEnabled } from '@/lib/cabinet/viewer'
import { getContacts } from '@/lib/contacts'
import { getSearchHints } from '@/lib/searchHints'
import { AssistantSlot } from '../AssistantSlot/AssistantSlot'
import { CabinetLink } from '../CabinetLink/CabinetLink'
import { CartButton } from '../CartButton/CartButton'
import { ContactList } from '../ContactList/ContactList'
import { Container } from '../Container/Container'
import { HeaderCta } from '../HeaderCta/HeaderCta'
import { HeaderShell } from '../HeaderShell/HeaderShell'
import { WhatsappIcon } from '../icons/icons'
import { Logo } from '../Logo/Logo'
import { MobileMenu } from '../MobileMenu/MobileMenu'
import { NavLinks } from '../NavLinks/NavLinks'
import { SiteSearch } from '../SiteSearch/SiteSearch'
import { SubNav } from '../SubNav/SubNav'
import { ThemeToggle } from '../ThemeToggle/ThemeToggle'
import styles from './SiteHeader.module.css'

/**
 * Общая шапка сайта в две строки, как на cad.kz (решение 08.12.2026), ширина — рамка --container.
 * 1) Закреплённая: логотип, широкое поле поиска (от 640 px; на телефоне — лупа), голова Лайни
 *    (ИИ-консультант, только на телефоне), тема, WhatsApp, личный кабинет
 *    (когда включён в админке), корзина, «Выбрать курс» (от 960 px).
 *    Когда вторая строка уехала — ещё «Курсы», «Расписание», «Компаниям».
 * 2) От 960 px, уезжает со страницей: разделы сайта, адрес и телефоны (SubNav).
 * Уже 960 px разделы и контакты — в меню.
 */
export async function SiteHeader() {
  const [contacts, hints, cabinet] = await Promise.all([
    getContacts(),
    getSearchHints(),
    cabinetEnabled(),
  ])
  return (
    <>
      <HeaderShell>
        <Container className={styles.bar}>
          <MobileMenu cabinet={cabinet} contacts={<ContactList contacts={contacts} />} />
          <Logo />
          <SiteSearch hints={hints} />
          <NavLinks layout="short" />
          <div className={styles.actions}>
            <AssistantSlot whatsappHref={contacts.whatsappHref} />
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
            {cabinet && <CabinetLink />}
            <CartButton />
            <span className={styles.cta}>
              <HeaderCta />
            </span>
          </div>
        </Container>
      </HeaderShell>
      <SubNav contacts={contacts} />
    </>
  )
}
