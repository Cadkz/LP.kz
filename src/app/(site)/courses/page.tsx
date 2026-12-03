import type { Metadata } from 'next'
import { SoonView } from '@/components/SoonView/SoonView'

export const metadata: Metadata = { title: 'Курсы' }

export default function Page() {
  return (
    <SoonView
      title="Курсы"
      text="Каталог курсов с фильтром по теме, программе и формату появится на этапе 2 — после переноса курсов со старого сайта."
    />
  )
}
