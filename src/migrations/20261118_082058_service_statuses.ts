import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_reservations_status" ADD VALUE 'seated';
  ALTER TYPE "public"."enum_reservations_status" ADD VALUE 'no-show';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "reservations" ALTER COLUMN "status" SET DATA TYPE text;
  ALTER TABLE "reservations" ALTER COLUMN "status" SET DEFAULT 'confirmed'::text;
  DROP TYPE "public"."enum_reservations_status";
  CREATE TYPE "public"."enum_reservations_status" AS ENUM('pending', 'confirmed', 'declined', 'cancelled');
  ALTER TABLE "reservations" ALTER COLUMN "status" SET DEFAULT 'confirmed'::"public"."enum_reservations_status";
  ALTER TABLE "reservations" ALTER COLUMN "status" SET DATA TYPE "public"."enum_reservations_status" USING "status"::"public"."enum_reservations_status";`)
}
