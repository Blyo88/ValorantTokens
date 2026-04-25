CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TYPE "KycStatus" AS ENUM ('pending', 'verified', 'rejected');
CREATE TYPE "LedgerType" AS ENUM ('deposit', 'entry', 'win', 'fee', 'withdrawal');
CREATE TYPE "MatchStatus" AS ENUM ('waiting', 'ongoing', 'finished');
CREATE TYPE "ParticipantResult" AS ENUM ('win', 'lose', 'pending');

CREATE TABLE "users" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "username" VARCHAR(32) NOT NULL,
  "email" VARCHAR(255) NOT NULL,
  "password_hash" TEXT NOT NULL,
  "kyc_status" "KycStatus" NOT NULL DEFAULT 'pending',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "wallets" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "available_balance" DECIMAL(19,4) NOT NULL DEFAULT 0,
  "locked_balance" DECIMAL(19,4) NOT NULL DEFAULT 0,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "wallets_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "wallet_available_non_negative" CHECK ("available_balance" >= 0),
  CONSTRAINT "wallet_locked_non_negative" CHECK ("locked_balance" >= 0)
);

CREATE TABLE "ledger_entries" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "amount" DECIMAL(19,4) NOT NULL,
  "type" "LedgerType" NOT NULL,
  "reference_id" VARCHAR(64) NOT NULL,
  "available_delta" DECIMAL(19,4) NOT NULL DEFAULT 0,
  "locked_delta" DECIMAL(19,4) NOT NULL DEFAULT 0,
  "metadata" JSONB,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ledger_entries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ledger_amount_positive" CHECK ("amount" > 0),
  CONSTRAINT "ledger_has_balance_delta" CHECK ("available_delta" <> 0 OR "locked_delta" <> 0)
);

CREATE TABLE "matches" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "entry_fee" DECIMAL(19,4) NOT NULL,
  "prize_pool" DECIMAL(19,4) NOT NULL DEFAULT 0,
  "platform_fee" DECIMAL(19,4) NOT NULL DEFAULT 0,
  "status" "MatchStatus" NOT NULL DEFAULT 'waiting',
  "max_participants" INTEGER NOT NULL DEFAULT 2,
  "created_by" UUID NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "finished_at" TIMESTAMP(3),
  CONSTRAINT "matches_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "match_entry_fee_positive" CHECK ("entry_fee" > 0),
  CONSTRAINT "match_prize_pool_non_negative" CHECK ("prize_pool" >= 0),
  CONSTRAINT "match_platform_fee_non_negative" CHECK ("platform_fee" >= 0),
  CONSTRAINT "match_max_participants_minimum" CHECK ("max_participants" >= 2)
);

CREATE TABLE "match_participants" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "match_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "result" "ParticipantResult" NOT NULL DEFAULT 'pending',
  "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "match_participants_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "users_username_key" ON "users"("username");
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "wallets_user_id_key" ON "wallets"("user_id");
CREATE UNIQUE INDEX "ledger_entries_user_id_type_reference_id_key" ON "ledger_entries"("user_id", "type", "reference_id");
CREATE INDEX "ledger_entries_user_id_created_at_idx" ON "ledger_entries"("user_id", "created_at");
CREATE INDEX "ledger_entries_reference_id_idx" ON "ledger_entries"("reference_id");
CREATE INDEX "matches_status_idx" ON "matches"("status");
CREATE INDEX "matches_created_by_idx" ON "matches"("created_by");
CREATE UNIQUE INDEX "match_participants_match_id_user_id_key" ON "match_participants"("match_id", "user_id");
CREATE INDEX "match_participants_user_id_idx" ON "match_participants"("user_id");

ALTER TABLE "wallets" ADD CONSTRAINT "wallets_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "matches" ADD CONSTRAINT "matches_created_by_fkey"
  FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "match_participants" ADD CONSTRAINT "match_participants_match_id_fkey"
  FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "match_participants" ADD CONSTRAINT "match_participants_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE OR REPLACE FUNCTION prevent_ledger_mutation()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'ledger_entries are immutable';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER ledger_entries_no_update
BEFORE UPDATE ON "ledger_entries"
FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation();

CREATE TRIGGER ledger_entries_no_delete
BEFORE DELETE ON "ledger_entries"
FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation();
