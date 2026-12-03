import { ButtonLink } from '../Button/Button'
import { Container } from '../Container/Container'
import styles from './HomeHero.module.css'

/**
 * Первый экран главной (этап 0 — каркас): кто мы и два главных пути — каталог и расписание.
 * Ближайшие курсы, популярные курсы и подбор появятся на этапе 2.
 */
export function HomeHero() {
  return (
    <section className={styles.hero}>
      <Container className={styles.inner}>
        <p className={styles.overline}>Авторизованный учебный центр Autodesk · с 2006 года</p>
        <h1 className={styles.title}>Курсы для проектировщиков — очно в Астане и онлайн</h1>
        <p className={styles.lead}>
          AutoCAD, Revit, 1С, ЛИРА, SCAD и другие программы с сертифицированными тренерами. Обучение
          без отрыва от работы, корпоративные группы и выездные курсы.
        </p>
        <div className={styles.actions}>
          <ButtonLink href="/courses">Каталог курсов</ButtonLink>
          <ButtonLink href="/schedule" variant="light">
            Расписание
          </ButtonLink>
        </div>
      </Container>
    </section>
  )
}
