import type { Faq } from '@/lib/coursePage'
import { CourseSection } from '../CourseSection/CourseSection'
import styles from './CourseFaq.module.css'

/** Вопросы и ответы: свои вопросы курса, затем общие; раскрываются без скриптов. */
export function CourseFaq({ items }: { items: Faq[] }) {
  if (!items.length) return null
  return (
    <CourseSection id="faq" title="Вопросы и ответы" split>
      <div className={styles.list}>
        {items.map((item) => (
          <details key={item.question} className={styles.item}>
            <summary className={styles.question}>{item.question}</summary>
            <p className={styles.answer}>{item.answer}</p>
          </details>
        ))}
      </div>
    </CourseSection>
  )
}
