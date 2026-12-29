import type { Metadata } from 'next'
import { ButtonLink } from '@/components/Button/Button'
import { CabinetEmails } from '@/components/CabinetEmails/CabinetEmails'
import { CabinetFrame, EXAMPLE_NAME } from '@/components/CabinetFrame/CabinetFrame'
import { CabinetPassword } from '@/components/CabinetPassword/CabinetPassword'
import { CabinetPhoto } from '@/components/CabinetPhoto/CabinetPhoto'
import { CabinetProfile } from '@/components/CabinetProfile/CabinetProfile'
import { CabinetRow, CabinetRows } from '@/components/CabinetRow/CabinetRow'
import { PageIntro } from '@/components/PageIntro/PageIntro'
import { dateToDay } from '@/domain/launchSync.mjs'
import { requireViewer } from '@/lib/cabinet/viewer'

export const metadata: Metadata = {
  title: 'Профиль',
  robots: { index: false, follow: false },
}

/** Профиль ученика строками: фото, о себе, почты, пароль, удаление. У сотрудника в просмотре — только чтение. */
export default async function CabinetProfilePage() {
  const viewer = await requireViewer()
  const { student, subject } = viewer
  const example = subject.kind === 'example'
  const emails =
    subject.kind === 'email' ? subject.emails : example ? ['name@mail.kz'] : ['почты нет']
  return (
    <CabinetFrame viewer={viewer} active="profile">
      <PageIntro title="Профиль" />
      <CabinetRows>
        <CabinetRow
          title="Фото"
          text="Видно в вашем кабинете и в шапке сайта. Другим ученикам не показываем."
        >
          <CabinetPhoto
            photo={student?.avatar ?? null}
            name={student?.name ?? (example ? EXAMPLE_NAME : null)}
            disabled={viewer.preview}
          />
        </CabinetRow>
        <CabinetRow
          title="Обо мне"
          text="Имя пишем в сертификатах. Обязательны только фамилия и имя, остальное — по желанию."
        >
          <CabinetProfile
            disabled={viewer.preview}
            titled={false}
            profile={{
              name: student?.name ?? (example ? EXAMPLE_NAME : ''),
              phone: student?.phone ?? '',
              city: student?.city ?? '',
              birthday: dateToDay(student?.birthday) || '',
              news: student?.news === true,
            }}
          />
        </CabinetRow>
        <CabinetRow title="Мои почты" text="Курсы и заказы со всех этих почт — в одном кабинете.">
          <CabinetEmails emails={emails} disabled={viewer.preview} titled={false} />
        </CabinetRow>
        {subject.kind === 'email' && (
          <CabinetRow title="Пароль" text="Им вы входите в кабинет вместе с почтой.">
            <CabinetPassword
              email={subject.email}
              hasPassword={Boolean(student?.passwordSetAt)}
              disabled={viewer.preview}
              titled={false}
            />
          </CabinetRow>
        )}
        <CabinetRow
          title="Удалить данные"
          text="Запрос уйдёт сотруднику центра. Удалятся кабинет и доступ к курсам — вернуть их нельзя."
        >
          <ButtonLink href="/cabinet/help?about=delete" variant="outline">
            Удалить мои данные
          </ButtonLink>
        </CabinetRow>
      </CabinetRows>
    </CabinetFrame>
  )
}
