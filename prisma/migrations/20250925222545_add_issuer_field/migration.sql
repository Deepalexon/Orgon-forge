/*
  Warnings:

  - Added the required column `issuer` to the `tokens` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "public"."tokens" ADD COLUMN "issuer" TEXT NOT NULL default '';
