import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20260130084005 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "ondc_provider" ("id" text not null, "name" text not null, "bpp_id" text not null, "bpp_uri" text not null, "is_active" boolean not null default true, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "ondc_provider_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ondc_provider_deleted_at" ON "ondc_provider" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "ondc_provider" cascade;`);
  }

}
