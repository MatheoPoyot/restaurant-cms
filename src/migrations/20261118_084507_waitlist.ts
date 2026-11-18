import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_waitlist_status" AS ENUM('waiting', 'offered', 'booked', 'expired', 'cancelled');
  CREATE TYPE "public"."enum_waitlist_locale" AS ENUM('fr', 'en', 'es', 'de', 'it');
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'offerWaitlist';
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'expireWaitlistOffers';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'offerWaitlist';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'expireWaitlistOffers';
  CREATE TABLE "waitlist" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tenant_id" integer,
  	"day" varchar NOT NULL,
  	"time" varchar NOT NULL,
  	"party_size" numeric NOT NULL,
  	"status" "enum_waitlist_status" DEFAULT 'waiting' NOT NULL,
  	"name" varchar NOT NULL,
  	"email" varchar NOT NULL,
  	"locale" "enum_waitlist_locale" DEFAULT 'fr',
  	"offer_expires_at" timestamp(3) with time zone,
  	"reservation_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "waitlist_id" integer;
  ALTER TABLE "waitlist" ADD CONSTRAINT "waitlist_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "waitlist" ADD CONSTRAINT "waitlist_reservation_id_reservations_id_fk" FOREIGN KEY ("reservation_id") REFERENCES "public"."reservations"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "waitlist_tenant_idx" ON "waitlist" USING btree ("tenant_id");
  CREATE INDEX "waitlist_day_idx" ON "waitlist" USING btree ("day");
  CREATE INDEX "waitlist_status_idx" ON "waitlist" USING btree ("status");
  CREATE INDEX "waitlist_offer_expires_at_idx" ON "waitlist" USING btree ("offer_expires_at");
  CREATE INDEX "waitlist_reservation_idx" ON "waitlist" USING btree ("reservation_id");
  CREATE INDEX "waitlist_updated_at_idx" ON "waitlist" USING btree ("updated_at");
  CREATE INDEX "waitlist_created_at_idx" ON "waitlist" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_waitlist_fk" FOREIGN KEY ("waitlist_id") REFERENCES "public"."waitlist"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_waitlist_id_idx" ON "payload_locked_documents_rels" USING btree ("waitlist_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "waitlist" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "waitlist" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_waitlist_fk";
  
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_log_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'sendReminders', 'anonymizeReservations');
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_log_task_slug" USING "task_slug"::"public"."enum_payload_jobs_log_task_slug";
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_task_slug" AS ENUM('inline', 'sendReminders', 'anonymizeReservations');
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_task_slug" USING "task_slug"::"public"."enum_payload_jobs_task_slug";
  DROP INDEX "payload_locked_documents_rels_waitlist_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "waitlist_id";
  DROP TYPE "public"."enum_waitlist_status";
  DROP TYPE "public"."enum_waitlist_locale";`)
}
