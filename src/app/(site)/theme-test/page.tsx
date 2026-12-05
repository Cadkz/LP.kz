import type { Metadata } from 'next'
import { PageIntro } from '@/components/PageIntro/PageIntro'
import { PageShell } from '@/components/PageShell/PageShell'
import { ThemeFxDemo } from '@/components/ThemeFxDemo/ThemeFxDemo'

/** Временная страница: владелец выбирает эффект смены темы. Удалить после выбора. */
export const metadata: Metadata = {
  title: 'Переход в тёмную тему — варианты',
  robots: { index: false, follow: false },
}

export default function ThemeTestPage() {
  return (
    <PageShell>
      <PageIntro
        title="Переход в тёмную тему"
        lead="Нажмите «Попробовать» у каждого варианта: тема переключится с этим эффектом. Нажмите ещё раз, чтобы вернуться."
      />
      <ThemeFxDemo />
    </PageShell>
  )
}
