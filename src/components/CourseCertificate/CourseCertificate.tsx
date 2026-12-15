import Image from 'next/image'
import type { Picture } from '@/lib/pictures'
import { CourseSection } from '../CourseSection/CourseSection'
import styles from './CourseCertificate.module.css'

/** Сертификат: текст из общих блоков и образец картинкой, если загружен. */
export function CourseCertificate({
  certificate,
}: {
  certificate: { text: string; image: Picture | null } | null
}) {
  if (!certificate) return null
  return (
    <CourseSection id="certificate" title="Сертификат">
      <div className={styles.box}>
        {certificate.text && <p className={styles.text}>{certificate.text}</p>}
        {certificate.image && (
          <Image
            src={certificate.image.url}
            alt={certificate.image.alt}
            width={certificate.image.width}
            height={certificate.image.height}
            sizes="(min-width: 1200px) 600px, (min-width: 960px) 48vw, 92vw"
            className={styles.image}
          />
        )}
      </div>
    </CourseSection>
  )
}
