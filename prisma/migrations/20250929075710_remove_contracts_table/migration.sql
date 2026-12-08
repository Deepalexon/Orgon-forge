/*
  Warnings:

  - You are about to drop the `contracts` table. If the table is not empty, all the data it contains will be lost.

*/
-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "public"."TokenType" ADD VALUE 'orc20_mintable';
ALTER TYPE "public"."TokenType" ADD VALUE 'orc20_blacklist';
ALTER TYPE "public"."TokenType" ADD VALUE 'orc20_whitelist';
ALTER TYPE "public"."TokenType" ADD VALUE 'orc20_mintable_blacklist';
ALTER TYPE "public"."TokenType" ADD VALUE 'orc20_mintable_whitelist';

-- AlterTable
ALTER TABLE "public"."tokens" ADD COLUMN     "abi" TEXT,
ADD COLUMN     "bytecode" TEXT,
ADD COLUMN     "deployed_tx" TEXT,
ADD COLUMN     "is_deployed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "network" TEXT NOT NULL DEFAULT 'testnet',
ADD COLUMN     "source_code" TEXT,
ADD COLUMN     "url" TEXT;
