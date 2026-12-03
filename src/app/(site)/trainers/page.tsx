import type { Metadata } from 'next'
import { SoonView } from '@/components/SoonView/SoonView'

export const metadata: Metadata = { title: 'Тренеры' }

export default function Page() {
  return (
    <SoonView title="Тренеры" text="Тренеры учебного центра и их резюме появятся на этапе 2." />
  )
}
