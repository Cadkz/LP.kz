import { ButtonLink } from '@/components/Button/Button'
import type { SearchHint } from '@/lib/searchHints'
import type { SiteSearchResult } from '@/lib/siteSearch'
import { CardGrid } from '../CardGrid/CardGrid'
import { CourseCard } from '../CourseCard/CourseCard'
import { EmptyState } from '../EmptyState/EmptyState'
import { NewsGrid } from '../NewsGrid/NewsGrid'
import { PageIntro } from '../PageIntro/PageIntro'
import { SearchAnswers } from '../SearchAnswers/SearchAnswers'
import { SearchBox } from '../SearchBox/SearchBox'
import { SearchFixed } from '../SearchFixed/SearchFixed'
import { SearchHints } from '../SearchHints/SearchHints'
import { TrainerCard } from '../TrainerCard/TrainerCard'
import styles from './SearchView.module.css'

/** Сколько найдено — словами: «3 курса», «1 тренер». */
function count(n: number, one: string, few: string, many: string) {
  const mod10 = n % 10
  const mod100 = n % 100
  const word =
    mod10 === 1 && mod100 !== 11
      ? one
      : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
        ? few
        : many
  return `${n} ${word}`
}

/**
 * Страница результатов поиска: поле с запросом, «Часто ищут», затем курсы, тренеры и новости
 * отдельными блоками. Ничего не нашлось — куда идти дальше.
 */
export function SearchView({
  query,
  result,
  hints,
}: {
  query: string
  result: SiteSearchResult
  hints: SearchHint[]
}) {
  const { answers, courses, trainers, news } = result
  const total = courses.length + trainers.length + news.length
  const found = [
    courses.length && count(courses.length, 'курс', 'курса', 'курсов'),
    trainers.length && count(trainers.length, 'тренер', 'тренера', 'тренеров'),
    news.length && count(news.length, 'новость', 'новости', 'новостей'),
  ].filter(Boolean)
  return (
    <>
      <PageIntro
        title={query ? `Поиск: «${query}»` : 'Поиск по сайту'}
        lead={query ? (total ? `Нашли ${found.join(', ')}.` : null) : 'Курсы, тренеры и новости.'}
      />
      <div className={styles.box}>
        <SearchBox key={query} variant="hero" initial={query} autoFocus={!query} />
        <SearchHints hints={hints} />
      </div>
      {result.fixed && (total > 0 || answers.length > 0) && <SearchFixed query={result.fixed} />}
      <SearchAnswers answers={answers} />
      {query && total === 0 && answers.length === 0 && (
        <EmptyState
          mascot="search"
          text={`По запросу «${query}» ничего не нашли. Попробуйте название программы или другое слово. Нужного курса нет — спросите нас: соберём группу или подскажем замену.`}
          actions={
            <>
              <ButtonLink href="/courses" size="sm">
                Весь каталог
              </ButtonLink>
              <ButtonLink href="/request?kind=question" variant="outline" size="sm">
                Задать вопрос
              </ButtonLink>
            </>
          }
        />
      )}
      {courses.length > 0 && (
        <section className={styles.block}>
          <h2 className={styles.title}>Курсы</h2>
          <CardGrid>
            {courses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </CardGrid>
        </section>
      )}
      {trainers.length > 0 && (
        <section className={styles.block}>
          <h2 className={styles.title}>Тренеры</h2>
          <CardGrid>
            {trainers.map((trainer) => (
              <TrainerCard key={trainer.slug} trainer={trainer} />
            ))}
          </CardGrid>
        </section>
      )}
      {news.length > 0 && (
        <section className={styles.block}>
          <h2 className={styles.title}>Новости</h2>
          <NewsGrid items={news} />
        </section>
      )}
    </>
  )
}
