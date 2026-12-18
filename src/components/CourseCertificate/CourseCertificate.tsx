import type { Picture } from '@/lib/pictures'
import { CertificateFlip } from '../CertificateFlip/CertificateFlip'
import { CourseSection } from '../CourseSection/CourseSection'
import styles from './CourseCertificate.module.css'

/**
 * Сертификат: текст из общих блоков и документы — Autodesk спереди, сертификат центра при наведении
 * (владелец 18.12.2026). Картинка центра — из админки, иначе образец из файлов сайта.
 */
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
        {certificate.image && <CertificateFlip back={certificate.image} />}
      </div>
    </CourseSection>
  )
}
