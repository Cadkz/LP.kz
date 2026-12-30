import type { ReactNode } from 'react'
import type { Step } from '@/lib/coursePage'
import { CourseSection } from '../CourseSection/CourseSection'
import styles from './CourseSteps.module.css'
import { StepText } from './StepText'

/**
 * «Как проходит обучение»: шаги на фирменной линии с узлами (30.12.2026), последний — красный. Общие пункты из «Страница курса — общие блоки», текст — про
 * выбранную группу. scene — иллюстрация над шагами (страница курса).
 */
export function CourseSteps({ steps, scene }: { steps: Step[]; scene?: ReactNode }) {
  if (!steps.length) return null
  return (
    <CourseSection id="how" title="Как проходит обучение">
      {scene && <div className={styles.scene}>{scene}</div>}
      <ol className={styles.list}>
        {steps.map((step) => (
          <li key={step.title} className={styles.item}>
            <h3 className={styles.title}>{step.title}</h3>
            <p className={styles.text}>
              <StepText step={step} />
            </p>
          </li>
        ))}
      </ol>
    </CourseSection>
  )
}
