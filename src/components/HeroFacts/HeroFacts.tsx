import { Award, CalendarCheck, MonitorPlay, Users } from 'lucide-react'
import styles from './HeroFacts.module.css'

/** Факты доверия под поиском первого экрана: коротко, с чем человек идёт к нам учиться. */
const FACTS = [
  { Icon: CalendarCheck, text: 'С 2006 года' },
  { Icon: MonitorPlay, text: 'Очно в Астане и онлайн в Zoom' },
  { Icon: Award, text: 'Сертификат после курса' },
  { Icon: Users, text: 'Группы для компаний от 5 человек' },
] as const

export function HeroFacts({ tone }: { tone: 'dark' | 'light' }) {
  return (
    <ul className={tone === 'dark' ? `${styles.facts} ${styles.dark}` : styles.facts}>
      {FACTS.map(({ Icon, text }) => (
        <li key={text} className={styles.fact}>
          <Icon size={16} strokeWidth={1.75} aria-hidden="true" className={styles.icon} />
          {text}
        </li>
      ))}
    </ul>
  )
}
