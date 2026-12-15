import type { Access } from 'payload'

/** Только администратор. */
export const isAdmin: Access = ({ req }) => req.user?.role === 'admin'

/** Администратор или редактор (маркетолог, администратор учебного центра). */
export const isEditor: Access = ({ req }) =>
  req.user?.role === 'admin' || req.user?.role === 'editor'

/** Сотрудник: администратор, редактор или менеджер (менеджеру — только заказы и заявки). */
export const isStaff: Access = ({ req }) =>
  req.user?.role === 'admin' || req.user?.role === 'editor' || req.user?.role === 'manager'

/** Гости видят только опубликованное, вошедшие пользователи — всё. */
export const publishedOrSignedIn: Access = ({ req }) =>
  req.user ? true : { status: { equals: 'published' } }

export const everyone: Access = () => true

/** Администратор видит всех, остальные только свою учётную запись. */
export const adminOrSelf: Access = ({ req }) => {
  if (req.user?.role === 'admin') return true
  return req.user ? { id: { equals: req.user.id } } : false
}
