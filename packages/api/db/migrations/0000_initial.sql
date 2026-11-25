CREATE TABLE "opengym_documents" (
	"kind" text NOT NULL,
	"id" text NOT NULL,
	"data" json NOT NULL,
	CONSTRAINT "opengym_documents_kind_id_pk" PRIMARY KEY("kind","id")
);
--> statement-breakpoint
CREATE TABLE "opengym_imports" (
	"name" text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE "opengym_profiles" (
	"id" text PRIMARY KEY NOT NULL,
	"data" json NOT NULL,
	"bytes" integer NOT NULL,
	"revision" json NOT NULL,
	"write_id" text
);
