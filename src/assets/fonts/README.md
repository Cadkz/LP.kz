# Шрифты для PDF

Golos Text Regular и SemiBold в TTF — для счёта на оплату (`src/lib/invoicePdf.ts`), те же файлы,
что у PDF на cad.kz. Сайт берёт шрифт из `public/fonts` (woff2); для PDF нужен цельный TTF:
кириллица, казахские буквы и латиница в одном файле. Tahoma в PDF не встраиваем (лицензия Microsoft).

Источник: пакет npm `@expo-google-fonts/golos-text` 0.4.2 (те же файлы, что в Google Fonts).
Лицензия — SIL Open Font License 1.1, текст в `OFL.txt`.
