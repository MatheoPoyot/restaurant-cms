import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_restaurant_settings_theme" ADD VALUE 'trattoria';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "restaurant_settings" ALTER COLUMN "theme" SET DATA TYPE text;
  ALTER TABLE "restaurant_settings" ALTER COLUMN "theme" SET DEFAULT 'printed'::text;
  DROP TYPE "public"."enum_restaurant_settings_theme";
  CREATE TYPE "public"."enum_restaurant_settings_theme" AS ENUM('printed', 'minimal', 'street', 'gastro', 'brasserie');
  ALTER TABLE "restaurant_settings" ALTER COLUMN "theme" SET DEFAULT 'printed'::"public"."enum_restaurant_settings_theme";
  ALTER TABLE "restaurant_settings" ALTER COLUMN "theme" SET DATA TYPE "public"."enum_restaurant_settings_theme" USING "theme"::"public"."enum_restaurant_settings_theme";`)
}
