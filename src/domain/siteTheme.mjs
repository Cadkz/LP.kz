// @ts-check
// Тёмная тема сайта (как на cad.kz): выбор посетителя хранится в его браузере.
// Без выбора — светлая тема.
export const THEME_STORAGE_KEY = 'lp-site-theme'

/** Выполняется синхронно до первого кадра: страница сразу в нужной теме, без вспышки. */
export const THEME_INIT_SCRIPT = `(() => {
  let preference;
  try { preference = localStorage.getItem('${THEME_STORAGE_KEY}'); } catch {}
  document.documentElement.dataset.siteTheme = preference === 'dark' ? 'dark' : 'light';
})();`
