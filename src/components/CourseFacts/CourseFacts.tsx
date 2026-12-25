import { Award, Clock } from 'lucide-react'
import { durationText } from '@/domain/duration.mjs'
import type { CourseCard } from '@/lib/catalog'
import styles from './CourseFacts.module.css'

/**
 * Факты курса: длительность и документ. Даты и формат — в карточке записи: формат бывает разным у
 * разных групп (аудит 25.12.2026, № 3).
 */
export function CourseFacts({ card, certificate }: { card: CourseCard; certificate: boolean }) {
  const facts = [
    card.duration ? { icon: Clock, text: durationText(card.duration) } : null,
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
