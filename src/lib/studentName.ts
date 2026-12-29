'use client'

import { useSyncExternalStore } from 'react'
import { NAME_COOKIE } from '@/domain/cabinetCode.mjs'

/**
 * Имя вошедшего ученика для шапки (18.12.2026): «Айгуль» вместо «Кабинет». Лежит в обычной cookie
 * рядом со входом — шапка общая для всех страниц, и читать вход на сервере значило бы собирать
 * каждую страницу заново для каждого посетителя (медленнее). Это только подпись: вход проверяет
 * сервер по cookie lp-student, которую страница прочитать не может.
 */
const EVENT = 'lp-student-name'
const MAX_AGE_S = 30 * 24 * 3600

function read() {
  const found = document.cookie.split('; ').find((part) => part.startsWith(`${NAME_COOKIE}=`))
  if (!found) return null
  try {
    return decodeURIComponent(found.slice(NAME_COOKIE.length + 1)) || null
  } catch {
    return null
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange)
  window.addEventListener('focus', onChange)
  return () => {
    window.removeEventListener(EVENT, onChange)
    window.removeEventListener('focus', onChange)
  }
}

/** Имя вошедшего или null; на сервере и до загрузки скриптов — null («Кабинет»). */
export function useStudentName() {
  return useSyncExternalStore(subscribe, read, () => null)
}

/** Записать имя (вход, смена ФИО) или стереть (выход: name = null). */
export function rememberStudentName(name: string | null) {
  if (read() === name) return
  const secure = window.location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = name
    ? `${NAME_COOKIE}=${encodeURIComponent(name)}; Path=/; Max-Age=${MAX_AGE_S}; SameSite=Lax${secure}`
    : `${NAME_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure}`
  window.dispatchEvent(new Event(EVENT))
}

const PHOTO_KEY = 'lp-student-photo'

function readPhoto() {
  // Входа нет (вышли, cookie закончилась) — чужому человеку за этим компьютером фото не показываем.
  if (!read()) return null
  try {
    return window.localStorage.getItem(PHOTO_KEY)
  } catch {
    return null
  }
}

/** Фото вошедшего для шапки: в cookie не помещается, поэтому лежит в памяти браузера. */
export function useStudentPhoto() {
  return useSyncExternalStore(subscribe, readPhoto, () => null)
}

/** Записать фото (кабинет открыт, фото сменили) или стереть (выход, фото убрали). */
export function rememberStudentPhoto(photo: string | null) {
  try {
    if (window.localStorage.getItem(PHOTO_KEY) === photo) return
    if (photo) window.localStorage.setItem(PHOTO_KEY, photo)
    else window.localStorage.removeItem(PHOTO_KEY)
  } catch {
    // Память браузера закрыта: в шапке останется значок.
  }
  window.dispatchEvent(new Event(EVENT))
}
