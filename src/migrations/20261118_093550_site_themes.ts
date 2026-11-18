import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_restaurant_settings_theme" AS ENUM('printed', 'minimal', 'street', 'gastro', 'brasserie');
  ALTER TYPE "public"."enum_restaurant_settings_font" ADD VALUE 'anton';
  ALTER TYPE "public"."enum_restaurant_settings_font" ADD VALUE 'poiret';
  ALTER TABLE "restaurant_settings" ADD COLUMN "theme" "enum_restaurant_settings_theme" DEFAULT 'printed' NOT NULL;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "restaurant_settings" ALTER COLUMN "font" SET DATA TYPE text;
  ALTER TABLE "restaurant_settings" ALTER COLUMN "font" SET DEFAULT 'playfair'::text;
  DROP TYPE "public"."enum_restaurant_settings_font";
  CREATE TYPE "public"."enum_restaurant_settings_font" AS ENUM('playfair', 'fraunces', 'cormorant', 'dm-serif', 'bricolage');
  ALTER TABLE "restaurant_settings" ALTER COLUMN "font" SET DEFAULT 'playfair'::"public"."enum_restaurant_settings_font";
  ALTER TABLE "restaurant_settings" ALTER COLUMN "font" SET DATA TYPE "public"."enum_restaurant_settings_font" USING "font"::"public"."enum_restaurant_settings_font";
  ALTER TABLE "restaurant_settings" DROP COLUMN "theme";
  DROP TYPE "public"."enum_restaurant_settings_theme";`)
}
