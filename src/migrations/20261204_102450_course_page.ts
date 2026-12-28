import { randomBytes } from 'node:crypto'
import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Черновик общих блоков страницы курса (ассистент, 04.12.2026) — по тому, что уже известно о
 * центре: занятия с тренером очно или в Zoom, помощь с установкой программы до старта (из
 * отзывов), счёт для организаций и рассрочка Kaspi (есть на сайте), группы от 5 человек.
 * Что не подтверждено (записи занятий, лицензия, сертификат) — владелец проверяет и ставит
 * галочку «Тексты проверены»; до неё рабочий сайт эти блоки не показывает.
 */
const DRAFT = {
  howItWorks: [
    {
      title: 'Занятия с тренером вживую',
      text: 'Онлайн — в Zoom, очно — в учебном центре в Астане. Тренер показывает всё на своём экране и отвечает на вопросы по ходу занятия.',
    },
    {
      title: 'Практика на каждом занятии',
      text: 'Вы повторяете за тренером в программе и выполняете задания между занятиями, чтобы закрепить навыки на своих примерах.',
    },
    {
      title: 'Записи занятий',
      text: 'Каждое онлайн-занятие записывается: пропущенное можно посмотреть, а сложную тему — пересмотреть.',
    },
    {
      title: 'Что нужно от вас',
      text: 'Компьютер с установленной программой и стабильный интернет. С установкой и проверкой версии программы поможем до старта курса.',
    },
  ],
  certificateText:
    'После курса вы получаете сертификат учебного центра «Лайн-Практик». По курсам Autodesk — сертификат авторизованного учебного центра Autodesk.',
  faq: [
    {
      question: 'Можно ли оплатить от организации?',
      answer:
        'Да. При записи выберите «Организация» и укажите БИН — сайт сразу сформирует счёт на оплату. Договор и закрывающие документы подготовит менеджер.',
    },
    {
      question: 'Можно ли оплатить в рассрочку?',
      answer:
        'У части курсов есть рассрочка Kaspi — она указана в условиях обучения вместе с платежом в месяц.',
    },
    {
      question: 'Нужна ли своя лицензия программы?',
      answer:
        'Для учёбы подойдёт учебная или пробная версия. Перед стартом менеджер подскажет, какую версию установить, и поможет проверить, что всё работает.',
    },
    {
      question: 'Что если я пропущу занятие?',
      answer:
        'Посмотрите запись занятия и задайте вопросы тренеру на следующем — он поможет догнать группу.',
    },
    {
      question: 'Не подходят даты. Что делать?',
      answer:
        'Напишите нам в WhatsApp или оставьте заявку: подскажем следующие даты или соберём группу от 5 человек под вашу компанию.',
    },
  ],
  whatsappText: 'Здравствуйте! Вопрос по курсу «{курс}», старт {старт}.',
}

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_reviews_status" AS ENUM('draft', 'published');
  CREATE TABLE "courses_audience" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "courses_audience_locales" (
  	"title" varchar NOT NULL,
  	"text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "courses_skills" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "courses_skills_locales" (
  	"text" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "courses_faq" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "courses_faq_locales" (
  	"question" varchar NOT NULL,
  	"answer" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "reviews" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"status" "enum_reviews_status" DEFAULT 'published' NOT NULL,
  	"position" varchar,
  	"company" varchar,
  	"course_id" integer,
  	"text" varchar NOT NULL,
  	"received" numeric,
  	"legacy_key" varchar,
  	"legacy_url" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "course_page_how_it_works" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "course_page_how_it_works_locales" (
  	"title" varchar NOT NULL,
  	"text" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "course_page_faq" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "course_page_faq_locales" (
  	"question" varchar NOT NULL,
  	"answer" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "course_page" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"confirmed" boolean DEFAULT false,
  	"certificate_image_id" integer,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "course_page_locales" (
  	"certificate_text" varchar,
  	"whatsapp_text" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "courses_locales" ADD COLUMN "outcome" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "reviews_id" integer;
  ALTER TABLE "courses_audience" ADD CONSTRAINT "courses_audience_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_audience_locales" ADD CONSTRAINT "courses_audience_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses_audience"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_skills" ADD CONSTRAINT "courses_skills_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_skills_locales" ADD CONSTRAINT "courses_skills_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses_skills"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_faq" ADD CONSTRAINT "courses_faq_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_faq_locales" ADD CONSTRAINT "courses_faq_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses_faq"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "reviews" ADD CONSTRAINT "reviews_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "course_page_how_it_works" ADD CONSTRAINT "course_page_how_it_works_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."course_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "course_page_how_it_works_locales" ADD CONSTRAINT "course_page_how_it_works_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."course_page_how_it_works"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "course_page_faq" ADD CONSTRAINT "course_page_faq_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."course_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "course_page_faq_locales" ADD CONSTRAINT "course_page_faq_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."course_page_faq"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "course_page" ADD CONSTRAINT "course_page_certificate_image_id_media_id_fk" FOREIGN KEY ("certificate_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "course_page_locales" ADD CONSTRAINT "course_page_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."course_page"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "courses_audience_order_idx" ON "courses_audience" USING btree ("_order");
  CREATE INDEX "courses_audience_parent_id_idx" ON "courses_audience" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "courses_audience_locales_locale_parent_id_unique" ON "courses_audience_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "courses_skills_order_idx" ON "courses_skills" USING btree ("_order");
  CREATE INDEX "courses_skills_parent_id_idx" ON "courses_skills" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "courses_skills_locales_locale_parent_id_unique" ON "courses_skills_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "courses_faq_order_idx" ON "courses_faq" USING btree ("_order");
  CREATE INDEX "courses_faq_parent_id_idx" ON "courses_faq" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "courses_faq_locales_locale_parent_id_unique" ON "courses_faq_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "reviews_course_idx" ON "reviews" USING btree ("course_id");
  CREATE UNIQUE INDEX "reviews_legacy_key_idx" ON "reviews" USING btree ("legacy_key");
  CREATE INDEX "reviews_updated_at_idx" ON "reviews" USING btree ("updated_at");
  CREATE INDEX "reviews_created_at_idx" ON "reviews" USING btree ("created_at");
  CREATE INDEX "course_page_how_it_works_order_idx" ON "course_page_how_it_works" USING btree ("_order");
  CREATE INDEX "course_page_how_it_works_parent_id_idx" ON "course_page_how_it_works" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "course_page_how_it_works_locales_locale_parent_id_unique" ON "course_page_how_it_works_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "course_page_faq_order_idx" ON "course_page_faq" USING btree ("_order");
  CREATE INDEX "course_page_faq_parent_id_idx" ON "course_page_faq" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "course_page_faq_locales_locale_parent_id_unique" ON "course_page_faq_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "course_page_certificate_image_idx" ON "course_page" USING btree ("certificate_image_id");
  CREATE UNIQUE INDEX "course_page_locales_locale_parent_id_unique" ON "course_page_locales" USING btree ("_locale","_parent_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_reviews_fk" FOREIGN KEY ("reviews_id") REFERENCES "public"."reviews"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_reviews_id_idx" ON "payload_locked_documents_rels" USING btree ("reviews_id");`)
  await seedDraft(db)
}

/**
 * Черновик — запросами, а не через Payload (29.12.2026): Payload читает блоки по нынешней схеме, и на
 * чистой базе миграция падала бы на столбцах, которые добавлены позже. На сайте она давно применена.
 */
async function seedDraft(db: MigrateUpArgs['db']) {
  const id = () => randomBytes(12).toString('hex')
  await db.execute(
    sql`insert into course_page (id, confirmed, updated_at, created_at) values (1, false, now(), now())`,
  )
  await db.execute(sql`select setval('course_page_id_seq', 1)`)
  await db.execute(
    sql`insert into course_page_locales (certificate_text, whatsapp_text, _locale, _parent_id)
        values (${DRAFT.certificateText}, ${DRAFT.whatsappText}, 'ru', 1)`,
  )
  for (const [i, { title, text }] of DRAFT.howItWorks.entries()) {
    const row = id()
    await db.execute(
      sql`insert into course_page_how_it_works (_order, _parent_id, id) values (${i + 1}, 1, ${row})`,
    )
    await db.execute(
      sql`insert into course_page_how_it_works_locales (title, text, _locale, _parent_id)
          values (${title}, ${text}, 'ru', ${row})`,
    )
  }
  for (const [i, { question, answer }] of DRAFT.faq.entries()) {
    const row = id()
    await db.execute(
      sql`insert into course_page_faq (_order, _parent_id, id) values (${i + 1}, 1, ${row})`,
    )
    await db.execute(
      sql`insert into course_page_faq_locales (question, answer, _locale, _parent_id)
          values (${question}, ${answer}, 'ru', ${row})`,
    )
  }
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "courses_audience" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_audience_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_skills" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_skills_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_faq" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_faq_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "reviews" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "course_page_how_it_works" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "course_page_how_it_works_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "course_page_faq" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "course_page_faq_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "course_page" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "course_page_locales" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "courses_audience" CASCADE;
  DROP TABLE "courses_audience_locales" CASCADE;
  DROP TABLE "courses_skills" CASCADE;
  DROP TABLE "courses_skills_locales" CASCADE;
  DROP TABLE "courses_faq" CASCADE;
  DROP TABLE "courses_faq_locales" CASCADE;
  DROP TABLE "reviews" CASCADE;
  DROP TABLE "course_page_how_it_works" CASCADE;
  DROP TABLE "course_page_how_it_works_locales" CASCADE;
  DROP TABLE "course_page_faq" CASCADE;
  DROP TABLE "course_page_faq_locales" CASCADE;
  DROP TABLE "course_page" CASCADE;
  DROP TABLE "course_page_locales" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_reviews_fk";
  
  DROP INDEX "payload_locked_documents_rels_reviews_id_idx";
  ALTER TABLE "courses_locales" DROP COLUMN "outcome";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "reviews_id";
  DROP TYPE "public"."enum_reviews_status";`)
}
