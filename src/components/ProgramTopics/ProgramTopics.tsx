import { bodyImages, type Topic, topicGroups } from '@/domain/programTopics.mjs'
import { BodyText } from '../BodyText/BodyText'
import styles from './ProgramTopics.module.css'

/** «Стены» и бледнее — «Способы создания, построения и редактирования». */
export function TopicText({ topic }: { topic: Topic }) {
  if (!topic.note) return <>{topic.name}</>
  return (
    <>
      <span className={styles.name}>{topic.name}</span>
      <span className={styles.note}>{topic.note}</span>
    </>
  )
}

/** Меньше тем — одной колонкой. */
const TWO_COLUMNS = 5

/** Темы раздела программы: подписи и пункты, длинный список — в две колонки от 640 px. */
export function ProgramTopics({ body }: { body: string }) {
  const images = bodyImages(body)
  return (
    <div className={styles.groups}>
      {topicGroups(body).map((group, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: порядок групп постоянный, подписи повторяются
        <div key={`${i}-${group.title ?? ''}`} className={styles.group}>
          {group.title && <p className={styles.title}>{group.title}</p>}
          {group.text && <p className={styles.text}>{group.text}</p>}
          {group.topics.length > 0 && (
            <ul
              className={
                group.topics.length >= TWO_COLUMNS ? `${styles.list} ${styles.two}` : styles.list
              }
            >
              {group.topics.map((topic, n) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: темы в тексте курса повторяются
                <li key={`${n}-${topic.name}`} className={styles.item}>
                  <TopicText topic={topic} />
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
      {images && <BodyText markup={images} />}
    </div>
  )
}
