import { Check } from 'lucide-react'
import { CourseSection } from '../CourseSection/CourseSection'
import styles from './CourseSkills.module.css'

/** «Чему научитесь»: пункты с галочкой, в две колонки от 640 px. */
export function CourseSkills({ items }: { items: string[] }) {
  if (!items.length) return null
  return (
    <CourseSection id="skills" title="Чему научитесь">
      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item} className={styles.item}>
            <Check size={20} strokeWidth={1.75} aria-hidden className={styles.icon} />
            {item}
          </li>
        ))}
      </ul>
    </CourseSection>
  )
}
