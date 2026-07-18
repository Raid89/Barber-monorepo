ALTER TABLE "Business"
ADD COLUMN "timezone" TEXT NOT NULL DEFAULT 'America/Bogota',
ADD COLUMN "privacyEmail" TEXT,
ADD COLUMN "privacyPhone" TEXT;

ALTER TABLE "Barber"
ADD COLUMN "availability" JSONB;

ALTER TABLE "Appointment"
ADD COLUMN "bookingSource" TEXT NOT NULL DEFAULT 'internal',
ADD COLUMN "dataConsentAt" TIMESTAMP(3),
ADD COLUMN "dataConsentVersion" TEXT;

UPDATE "Business" AS business
SET "privacyEmail" = owner.email
FROM "User" AS owner
WHERE owner."businessId" = business.id
  AND owner.role = 'owner'
  AND business."privacyEmail" IS NULL;
