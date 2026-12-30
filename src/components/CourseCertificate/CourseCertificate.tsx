import type { Picture } from '@/lib/pictures'
import { CertificateFlip } from '../CertificateFlip/CertificateFlip'
import { CourseSection } from '../CourseSection/CourseSection'
import styles from './CourseCertificate.module.css'

/**
 * Сертификат: текст из общих блоков и документы — у курсов Autodesk свидетельство Autodesk спереди,
 * сертификат центра при наведении; у остальных — только сертификат центра (владелец 18.12.2026).
 * Картинка центра — из админки, иначе образец из файлов сайта.
 */
export function CourseCertificate({
  certificate,
}: {
  certificate: { text: string; image: Picture | null; autodesk: boolean } | null
}) {
  if (!certificate) return null
  return (
    <CourseSection id="certificate" title="Сертификат">
      <div className={styles.box}>
        {certificate.text && <p className={styles.text}>{certificate.text}</p>}
        {certificate.image && (
          <CertificateFlip back={certificate.image} autodesk={certificate.autodesk} />
        )}
      </div>
    </CourseSection>
  )
}
