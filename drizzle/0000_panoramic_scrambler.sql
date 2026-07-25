CREATE TABLE "test" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" varchar(255),
	"created_at" timestamp DEFAULT now()
);
