import {
  Building2,
  CalendarDays,
  GraduationCap,
  House,
  Inbox,
  Mail,
  MessageSquareQuote,
  Newspaper,
  Phone,
  ShoppingBag,
  UserRound,
} from 'lucide-react'

/** Значки частых разделов админки: одни и те же в меню и на рабочем столе. */
export const ADMIN_ICONS = {
  orders: ShoppingBag,
  requests: Inbox,
  letters: Mail,
  courses: GraduationCap,
  dates: CalendarDays,
  trainers: UserRound,
  reviews: MessageSquareQuote,
  news: Newspaper,
  home: House,
  companies: Building2,
  contacts: Phone,
} as const
