import type { Metadata } from 'next'
import { SoonView } from '@/components/SoonView/SoonView'

export const metadata: Metadata = { title: 'Расписание' }

export default function Page() {
  return (
    <SoonView
      title="Расписание"
      text="Расписание списком и календарём появится на этапе 2. Данные будут приходить из Google-таблицы «Расписание курсов»."
    />
  )
}
