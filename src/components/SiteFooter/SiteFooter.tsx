import Image from 'next/image'
import Link from 'next/link'
import { FOOTER_COLUMNS } from '@/domain/siteNav.mjs'
import { cabinetEnabled } from '@/lib/cabinet/viewer'
import { getContacts } from '@/lib/contacts'
import { isProduction } from '@/lib/seo'
import autodesk from '../../../public/images/brand/autodesk-training-center-white.png'
import { Container } from '../Container/Container'
import { FooterContacts } from '../FooterContacts/FooterContacts'
import { Logo } from '../Logo/Logo'
import styles from './SiteFooter.module.css'

/**
 * Общий подвал: тёмный лист во всю ширину экрана со скруглённым верхом, как на cad.kz, в цвете
 * Лайн-Практик. Логотип и текст о центре, две колонки ссылок, контакты; внизу знак
 * Autodesk Authorized Training Center и строка с годом.
 */
export async function SiteFooter() {
  const [contacts, cabinet] = await Promise.all([getContacts(), cabinetEnabled()])
  const year = new Date().getFullYear()
  return (
    <footer className={styles.footer}>
      <Container>
        <div className={styles.grid}>
          <div className={styles.brand}>
            <Logo tone="white" />
            {contacts.footerText && <p className={styles.text}>{contacts.footerText}</p>}
          </div>
          {FOOTER_COLUMNS.map((column, index) => (
            <nav key={column.title} className={styles.column} aria-label={column.title}>
              <p className={styles.title}>{column.title}</p>
              {column.links.map((link) => (
                <Link key={link.href} href={link.href} className={styles.link}>
                  {link.title}
                </Link>
              ))}
              {cabinet && index === 0 && (
                <Link href="/cabinet" className={styles.link}>
                  Личный кабинет
                </Link>
              )}
            </nav>
          ))}
          <div className={styles.contacts}>
            <p className={styles.title}>Контакты</p>
            <FooterContacts contacts={contacts} />
          </div>
        </div>
        <div className={styles.bottom}>
          <Image
            src={autodesk}
            alt="Autodesk Authorized Training Center"
            className={styles.partner}
            sizes="160px"
          />
          <div className={styles.copy}>
            <span>© {year} Учебный центр «Лайн-Практик»</span>
            {!isProduction() && <span className={styles.test}>Тестовая версия сайта</span>}
          </div>
        </div>
      </Container>
    </footer>
  )
}
