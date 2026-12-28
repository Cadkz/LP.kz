import type { Faq } from '@/lib/coursePage'
import { CourseSection } from '../CourseSection/CourseSection'
import styles from './CourseFaq.module.css'
import { InstallmentAnswer } from './InstallmentAnswer'

/**
 * Вопросы и ответы: свои вопросы курса, затем общие; раскрываются без скриптов. Ответ на общий вопрос о
 * рассрочке — про этот курс и выбранную группу.
 */
export function CourseFaq({
  items,
  installment,
}: {
  items: Faq[]
  /** Рассрочка у курса не выключена; курс в записи. Нет — вопросы не о курсе («Компаниям»). */
  installment?: { possible: boolean; recorded: boolean }
}) {
  if (!items.length) return null
  return (
    <CourseSection id="faq" title="Вопросы и ответы" split>
      <div className={styles.list}>
        {items.map((item) => (
          <details key={item.question} className={styles.item}>
            <summary className={styles.question}>{item.question}</summary>
            <p className={styles.answer}>
              {item.installment && installment ? (
                <InstallmentAnswer {...installment} />
              ) : (
                item.answer
              )}
            </p>
          </details>
        ))}
      </div>
    </CourseSection>
  )
}
