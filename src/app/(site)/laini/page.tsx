import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { MascotGallery } from '@/components/MascotGallery/MascotGallery'
import { PageIntro } from '@/components/PageIntro/PageIntro'
import { PageShell } from '@/components/PageShell/PageShell'
import { isProduction } from '@/lib/seo'

export const metadata: Metadata = {
  title: 'Лайни — позы персонажа',
  robots: { index: false, follow: false },
}

/** Служебная страница тестовой копии: все позы Лайни. На рабочем сайте её нет (404). */
export default function LainiPage() {
  if (isProduction()) notFound()
  return (
    <PageShell>
      <PageIntro
        title="Лайни — позы персонажа"
        lead="Служебная страница тестового сайта, на рабочем её не будет. Лайни моргает раз в 4–7 секунд и ещё раз при наведении: глаза полуприкрыты → закрыты → полуприкрыты."
      />
      <MascotGallery />
    </PageShell>
  )
}
