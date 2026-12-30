ALTER TABLE "exams" ADD COLUMN "steps" jsonb;--> statement-breakpoint
ALTER TABLE "exams" ADD COLUMN "documents" jsonb;--> statement-breakpoint
ALTER TABLE "exams" ADD COLUMN "last_cycle" jsonb DEFAULT '[]'::jsonb NOT NULL;