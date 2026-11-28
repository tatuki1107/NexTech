CREATE TABLE "account_password_resets" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"token_hash" varchar(64) NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "account_password_resets_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "organizer_invitations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizer_id" uuid NOT NULL,
	"email" varchar(254) NOT NULL,
	"member_role" varchar(32) NOT NULL,
	"token_hash" varchar(64) NOT NULL,
	"created_by" uuid,
	"expires_at" timestamp with time zone NOT NULL,
	"delivered_at" timestamp with time zone,
	"accepted_at" timestamp with time zone,
	CONSTRAINT "organizer_invitations_token_hash_unique" UNIQUE("token_hash"),
	CONSTRAINT "organizer_invitation_role_valid" CHECK ("organizer_invitations"."member_role" in ('editor', 'viewer'))
);
--> statement-breakpoint
ALTER TABLE "organizer_members" DROP CONSTRAINT "organizer_members_member_role_valid";--> statement-breakpoint
ALTER TABLE "auth_sessions" ADD COLUMN "credential_version" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "auth_sessions" ADD COLUMN "persistent" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "organizers" ADD COLUMN "display_name" varchar(100);--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "profile_audience" varchar(20) DEFAULT 'private' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "personalize_recommendations" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "improve_service" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "credential_version" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "account_password_resets" ADD CONSTRAINT "account_password_resets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organizer_invitations" ADD CONSTRAINT "organizer_invitations_organizer_id_organizers_id_fk" FOREIGN KEY ("organizer_id") REFERENCES "public"."organizers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organizer_invitations" ADD CONSTRAINT "organizer_invitations_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "organizer_invitation_email_index" ON "organizer_invitations" USING btree ("organizer_id","email");--> statement-breakpoint
ALTER TABLE "organizer_members" ADD CONSTRAINT "organizer_members_member_role_valid" CHECK ("organizer_members"."member_role" in ('owner', 'admin', 'member', 'editor', 'viewer'));--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_profile_audience_valid" CHECK ("users"."profile_audience" in ('organizers', 'private'));