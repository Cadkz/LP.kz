'use client'

import type { HandoffPrefill } from '@/lib/useAssistant'
import { Button, ButtonLink } from '../Button/Button'
import { WhatsappIcon } from '../icons/icons'

type Props = {
  /** Лайни подготовила передачу менеджеру — кнопка открывает форму с собранным. */
  handoff?: HandoffPrefill
  /** Ссылка WhatsApp с готовым текстом: курс и цена — под ответом с ценой. */
  whatsapp?: string | null
  onHandoff: (prefill?: HandoffPrefill) => void
}

/**
 * Кнопки под ответом Лайни (как у Кадди, аудит cad.kz 21.10.2026): форма для менеджера вместо
 * вопросов «как к вам обращаться?» и «подскажите телефон» и «Прислать в WhatsApp» под ценой —
 * клиенту приходит в WhatsApp готовый текст с курсом и ценой. Обёртку с отступами даёт лента.
 */
export function AssistantReplyActions({ handoff, whatsapp, onHandoff }: Props) {
  return (
    <>
      {handoff && (
        <Button size="sm" onClick={() => onHandoff(handoff)}>
          {handoff.name && handoff.phone
            ? 'Проверить и передать менеджеру'
            : 'Оставить контакты менеджеру'}
        </Button>
      )}
      {whatsapp && (
        <ButtonLink href={whatsapp} variant="outline" size="sm" external>
          <WhatsappIcon size={16} />
          Прислать в WhatsApp
        </ButtonLink>
      )}
    </>
  )
}
