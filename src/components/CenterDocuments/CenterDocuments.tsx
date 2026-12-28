import Image from 'next/image'
import styles from './CenterDocuments.module.css'

/**
 * Документы центра: авторизация Autodesk (ATC) и образец сертификата слушателя. Сканы лежат
 * в public/images/certificates — это постоянные документы центра, как логотип; авторизацию
 * Autodesk продлевают раз в год — новый скан заменить тем же файлом.
 */
const DOCUMENTS = [
  {
    src: '/images/certificates/autodesk-atc.webp',
    width: 1123,
    height: 794,
    alt: 'Свидетельство Autodesk: «Лайн-Практик» — авторизованный учебный центр (ATC) в Астане',
    title: 'Авторизованный учебный центр Autodesk',
    text: 'Autodesk подтверждает: «Лайн-Практик» — Authorized Training Center и Learning Partner в Казахстане. Курсы ведут сертифицированные инструкторы.',
  },
  {
    src: '/images/certificates/lp-certificate-sample.webp',
    width: 1144,
    height: 810,
    alt: 'Образец сертификата учебного центра «Лайн-Практик» о прохождении курса',
    title: 'Сертификат о прохождении курса',
    text: 'Получает каждый, кто прошёл обучение: номер сертификата, имя, название курса и объём в часах.',
  },
]

/** small — заголовок кеглем блоков страницы («Компаниям»), а не секции. */
export function CenterDocuments({ small = false }: { small?: boolean }) {
  return (
    <section className={styles.section} aria-labelledby="center-documents">
      <h2
        id="center-documents"
        className={small ? `${styles.title} ${styles.small}` : styles.title}
      >
        Документы центра
      </h2>
      <ul className={styles.grid}>
        {DOCUMENTS.map((doc) => (
          <li key={doc.src} className={styles.card} data-reveal="">
            <a
              href={doc.src}
              target="_blank"
              rel="noreferrer"
              className={styles.picture}
              aria-label={`${doc.title} — открыть крупно`}
            >
              <Image
                src={doc.src}
                alt={doc.alt}
                width={doc.width}
                height={doc.height}
                sizes="(min-width: 640px) 600px, 92vw"
                className={styles.image}
              />
            </a>
            <h3 className={styles.name}>{doc.title}</h3>
            <p className={styles.text}>{doc.text}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
