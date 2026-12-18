import Image from 'next/image'
import type { Picture } from '@/lib/pictures'
import styles from './CertificateFlip.module.css'

/** Свидетельство Autodesk: «Лайн-Практик» — авторизованный учебный центр. */
const AUTODESK = {
  url: '/images/certificates/autodesk-atc.webp',
  alt: 'Свидетельство Autodesk: «Лайн-Практик» — авторизованный учебный центр (ATC)',
}

/**
 * Сертификат на странице курса (владелец 18.12.2026): у курсов по программам Autodesk спереди —
 * документ Autodesk, при наведении карточка переворачивается и показывает сертификат центра. Без
 * скриптов: на экранах без мыши (телефон) переворота нет — оба документа стоят друг под другом.
 * У остальных курсов (ЛИРА, 1С, сметы…) — только сертификат центра, без Autodesk: иначе можно
 * подумать, что по ним тоже выдают документ Autodesk.
 */
export function CertificateFlip({ back, autodesk }: { back: Picture; autodesk: boolean }) {
  const sizes = '(min-width: 1200px) 600px, (min-width: 960px) 48vw, 92vw'
  if (!autodesk) {
    return (
      <div className={`${styles.face} ${styles.single}`}>
        <Image src={back.url} alt={back.alt} fill sizes={sizes} />
      </div>
    )
  }
  return (
    <div className={styles.flip}>
      <div className={styles.card}>
        <div className={styles.face}>
          <Image src={AUTODESK.url} alt={AUTODESK.alt} fill sizes={sizes} />
        </div>
        <div className={`${styles.face} ${styles.back}`}>
          <Image src={back.url} alt={back.alt} fill sizes={sizes} />
        </div>
      </div>
    </div>
  )
}
