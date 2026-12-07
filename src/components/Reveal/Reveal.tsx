import type { ReactNode } from 'react'

/**
 * Плавное появление блока при прокрутке (как на cad.kz): прозрачность, лёгкое размытие и подъём.
 * Правила — в src/styles/base.css ([data-reveal]), запуск — RevealObserver в общем layout.
 * Карточки списков ставят data-reveal сами; этой обёрткой — отдельные блоки. Первый экран не
 * оборачивать.
 */
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={className} data-reveal="">
      {children}
    </div>
  )
}
