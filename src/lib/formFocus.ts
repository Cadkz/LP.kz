/**
 * Довести человека до места, где нужно что-то сделать (аудит 14.12): на телефоне форма корзины
 * длинная, и кнопка внизу или ошибка «Проверьте поля» без прокрутки не видны.
 */

/** Прокрутить к полю и поставить в него курсор. */
export function focusField(node: HTMLElement) {
  node.scrollIntoView({ behavior: 'smooth', block: 'center' })
  node.focus({ preventScroll: true })
}

/** Первое поле с ошибкой; нет — false. */
export function focusFirstError(form: HTMLElement) {
  const node = form.querySelector<HTMLElement>('[aria-invalid="true"]')
  if (node) focusField(node)
  return Boolean(node)
}

/** Первое пустое обязательное поле; всё заполнено — null. */
export function emptyField(form: HTMLElement) {
  return (
    [...form.querySelectorAll<HTMLInputElement>('input[aria-required="true"]')].find(
      (input) => !input.value.trim(),
    ) ?? null
  )
}

/**
 * Первое пустое обязательное поле, потом неотмеченное согласие; всё заполнено — false.
 * @param form форма корзины
 */
export function focusFirstEmpty(form: HTMLElement) {
  const empty = emptyField(form)
  const consent = form.querySelector<HTMLInputElement>('input[name="consent"]')
  const node = empty ?? (consent && !consent.checked ? consent : null)
  if (node) focusField(node)
  return Boolean(node)
}
