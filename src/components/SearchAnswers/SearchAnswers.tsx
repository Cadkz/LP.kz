import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import type { SearchSuggestion } from '@/lib/siteSearch'
import styles from './SearchAnswers.module.css'

/** Короткие ответы над результатами поиска: «Очное обучение», «Рассрочка Kaspi», «Курсы для сметчика». */
export function SearchAnswers({ answers }: { answers: SearchSuggestion[] }) {
  if (!answers.length) return null
  return (
    <ul className={styles.list} aria-label="Коротко">
      {answers.map((answer) => (
        <li key={answer.href}>
          <Link href={answer.href} className={styles.answer}>
            <span className={styles.text}>
              <span className={styles.title}>{answer.title}</span>
              {answer.note && <span className={styles.note}>{answer.note}</span>}
            </span>
            <ArrowRight size={20} strokeWidth={1.75} aria-hidden="true" className={styles.arrow} />
          </Link>
        </li>
      ))}
    </ul>
  )
}
