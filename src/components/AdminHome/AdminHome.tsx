import { Plus, Search } from 'lucide-react'
import Link from 'next/link'
import type { AdminViewServerProps } from 'payload'
import { adminHome, LETTERS } from '@/lib/adminHome'
import { ADMIN_MAIN, ADMIN_MORE, type AdminLink, adminSections } from '@/lib/adminMenu'
import { ADMIN_ICONS } from '../AdminMenu/adminIcons'
import styles from './AdminHome.module.css'

const CREATE = [
  { href: '/admin/collections/publications/create', label: 'Новость' },
  { href: '/admin/collections/reviews/create', label: 'Отзыв' },
  { href: '/admin/collections/courses/create', label: 'Курс' },
  { href: '/admin/collections/launches/create', label: 'Группа' },
  { href: '/admin/collections/promo-codes/create', label: 'Промокод' },
]

function Tile({ link, count }: { link: AdminLink; count?: number }) {
  const Icon = link.icon ? ADMIN_ICONS[link.icon] : null
  return (
    <li>
      <Link href={link.href} className={styles.tile}>
        {Icon && <Icon size={20} strokeWidth={1.75} aria-hidden="true" className={styles.icon} />}
        <span className={styles.name}>
          {link.label}
          {count ? <span className={styles.new}>+{count} за неделю</span> : null}
        </span>
        <span className={styles.note}>{link.note}</span>
      </Link>
    </li>
  )
}

/**
 * Рабочий стол админки (18.12.2026, вместо 28 одинаковых плиток): поиск курса, «Добавить», что
 * требует внимания, частые разделы с пояснением и ближайшие группы; редкое — свёрнуто внизу.
 */
export async function AdminHome({ initPageResult }: AdminViewServerProps) {
  const { payload, user } = initPageResult.req
  const role = (user as { role?: string } | null)?.role
  const manager = role === 'manager'
  const home = await adminHome(payload)
  const counts: Record<string, number> = {
    '/admin/collections/orders': home.orders,
    '/admin/collections/course-requests': home.requests,
  }
  const main = adminSections(ADMIN_MAIN, role)
  const alerts = manager ? home.alerts.filter((alert) => alert.href === LETTERS) : home.alerts
  return (
    <div className={styles.root}>
      <header className={styles.head}>
        <h1 className={styles.title}>Рабочий стол</h1>
        <a href="/" target="_blank" rel="noreferrer" className={styles.site}>
          Открыть сайт
        </a>
      </header>

      {!manager && (
        <div className={styles.quick}>
          <form action="/admin/collections/courses" method="get" className={styles.search}>
            <Search size={20} strokeWidth={1.75} aria-hidden="true" />
            <input
              type="search"
              name="search"
              placeholder="Найти курс, чтобы исправить"
              aria-label="Найти курс"
            />
          </form>
          <ul className={styles.create} aria-label="Добавить">
            {CREATE.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={styles.add}>
                  <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {alerts.length > 0 && (
        <section className={styles.alerts} aria-labelledby="admin-alerts">
          <h2 id="admin-alerts" className={styles.heading}>
            Требует внимания
          </h2>
          <ul className={styles.rows}>
            {alerts.map((alert) => (
              <li key={alert.href} className={styles.alert}>
                {alert.text}
                <Link href={alert.href}>{alert.action}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className={styles.columns}>
        <div className={styles.sections}>
          {main.map((section) => (
            <section key={section.title} aria-label={section.title}>
              <h2 className={styles.heading}>{section.title}</h2>
              <ul className={styles.tiles}>
                {section.links.map((link) => (
                  <Tile key={link.href} link={link} count={counts[link.href]} />
                ))}
              </ul>
            </section>
          ))}
        </div>
        {!manager && home.groups.length > 0 && (
          <section className={styles.groups} aria-labelledby="admin-groups">
            <h2 id="admin-groups" className={styles.heading}>
              Ближайшие группы
            </h2>
            <ul className={styles.rows}>
              {home.groups.map((group) => (
                <li key={group.id}>
                  <Link href={`/admin/collections/launches/${group.id}`} className={styles.group}>
                    <span className={styles.date}>{group.start}</span>
                    <span className={styles.groupText}>
                      {group.title}
                      <span className={styles.note}>
                        {[
                          group.trainer ?? 'тренер не выбран',
                          group.seats === null ? null : `мест: ${group.seats}`,
                          group.open ? null : 'резерв',
                        ]
                          .filter(Boolean)
                          .join(', ')}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <section aria-labelledby="admin-more">
        <h2 id="admin-more" className={styles.heading}>
          Остальное
        </h2>
        <div className={styles.more}>
          {adminSections(ADMIN_MORE, role).map((section) => (
            <div key={section.title}>
              <h3 className={styles.moreTitle}>{section.title}</h3>
              <ul className={styles.links}>
                {section.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} title={link.note}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
