CREATE TABLE "event_images" (
	"event_id" uuid PRIMARY KEY NOT NULL,
	"content_type" varchar(16) NOT NULL,
	"data" "bytea" NOT NULL,
	CONSTRAINT "event_images_content_type" CHECK ("event_images"."content_type" in ('image/jpeg', 'image/png', 'image/webp')),
	CONSTRAINT "event_images_data_size" CHECK (octet_length("event_images"."data") between 1 and 1048576)
);
--> statement-breakpoint
ALTER TABLE "event_images" ADD CONSTRAINT "event_images_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;