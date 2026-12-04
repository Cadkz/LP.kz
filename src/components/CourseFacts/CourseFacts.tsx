import { Award, CalendarDays, Clock, MonitorPlay } from 'lucide-react'
import { type CourseCard, FORMAT_LABELS } from '@/lib/catalog'
import styles from './CourseFacts.module.css'

/** Полоса фактов под обложкой: длительность, формат, ближайший старт, документ. */
export function CourseFacts({ card, certificate }: { card: CourseCard; certificate: boolean }) {
  const facts = [
    card.duration ? { icon: Clock, text: card.duration } : null,
    card.formats.length
      ? { icon: MonitorPlay, text: card.formats.map((f) => FORMAT_LABELS[f]).join(' или ') }
      : null,
    card.next
      ? { icon: CalendarDays, text: `Старт ${card.next.period}` }
      : { icon: CalendarDays, text: 'Даты под вашу группу' },
    certificate ? { icon: Award, text: 'Сертификат' } : null,
  ].flatMap((fact) => (fact ? [fact] : []))
  return (
    <ul className={styles.facts} aria-label="Коротко о курсе">
      {facts.map(({ icon: Icon, text }) => (
        <li key={text} className={styles.fact}>
          <Icon size={20} strokeWidth={1.75} aria-hidden className={styles.icon} />
          {text}
        </li>
      ))}
    </ul>
  )
}
