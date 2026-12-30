CREATE TABLE "data_updates" (
	"id" serial PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"status" text NOT NULL,
	"source_id" integer,
	"entity_type" text,
	"entity_id" integer,
	"title" text NOT NULL,
	"quotes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"before" jsonb,
	"after" jsonb,
	"url" text NOT NULL,
	"by" text DEFAULT 'reader' NOT NULL,
	"decided_by" integer,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "purpose" text;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "workplaces" jsonb;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "further" text;--> statement-breakpoint
ALTER TABLE "exams" ADD COLUMN "purpose" text;--> statement-breakpoint
ALTER TABLE "scholarships" ADD COLUMN "kind" text DEFAULT 'central' NOT NULL;--> statement-breakpoint
ALTER TABLE "scholarships" ADD COLUMN "streams" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "scholarships" ADD COLUMN "purpose" text;--> statement-breakpoint
ALTER TABLE "scholarships" ADD COLUMN "steps" jsonb;--> statement-breakpoint
ALTER TABLE "scholarships" ADD COLUMN "date_note" text;--> statement-breakpoint
ALTER TABLE "scholarships" ADD COLUMN "reader" jsonb;--> statement-breakpoint
ALTER TABLE "scholarships" ADD COLUMN "checked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "sources" ADD COLUMN "snapshot" text;--> statement-breakpoint
ALTER TABLE "data_updates" ADD CONSTRAINT "data_updates_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_updates" ADD CONSTRAINT "data_updates_decided_by_users_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "updates_when_idx" ON "data_updates" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "updates_entity_idx" ON "data_updates" USING btree ("entity_type","entity_id");