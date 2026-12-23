CREATE SCHEMA IF NOT EXISTS "public";

CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'MEMBER');

CREATE TYPE "AccessLevel" AS ENUM ('READ', 'WRITE', 'EDIT');

CREATE TYPE "RegionLevel" AS ENUM ('PROVINCE', 'CITY', 'DISTRICT');

CREATE TYPE "ContentType" AS ENUM ('FOOD', 'LODGING', 'ATTRACTION', 'TRANSPORT');

CREATE TYPE "EntryStatus" AS ENUM ('CONSIDERING', 'PLANNED', 'VISITED');

CREATE TYPE "FeedbackKind" AS ENUM ('RATING', 'EXPERIENCE');

CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "sessionVersion" INTEGER NOT NULL DEFAULT 0,
    "displayName" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'MEMBER',
    "accessLevel" "AccessLevel" NOT NULL DEFAULT 'READ',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Invitation" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdById" TEXT NOT NULL,

    CONSTRAINT "Invitation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Setting" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "editDelegationEnabled" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Setting_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Region" (
    "id" TEXT NOT NULL,
    "code" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "level" "RegionLevel" NOT NULL,
    "parentId" TEXT,

    CONSTRAINT "Region_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Guide" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "provinceName" TEXT NOT NULL,
    "cityName" TEXT NOT NULL,
    "cityCode" INTEGER NOT NULL,
    "coverUrl" TEXT,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Guide_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "GuideItem" (
    "id" TEXT NOT NULL,
    "legacyKey" TEXT NOT NULL,
    "guideId" TEXT NOT NULL,
    "type" "ContentType" NOT NULL DEFAULT 'FOOD',
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "recommendedDishes" TEXT NOT NULL,
    "locationText" TEXT NOT NULL,
    "districtCode" INTEGER,
    "status" "EntryStatus" NOT NULL DEFAULT 'CONSIDERING',
    "networkMentions" INTEGER NOT NULL DEFAULT 0,
    "sourceParts" JSONB,
    "photoUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GuideItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Feedback" (
    "id" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "kind" "FeedbackKind" NOT NULL,
    "body" TEXT,
    "score" INTEGER,
    "identityTag" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "ratingKey" TEXT,

    CONSTRAINT "Feedback_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

CREATE UNIQUE INDEX "Invitation_tokenHash_key" ON "Invitation"("tokenHash");

CREATE INDEX "Invitation_email_idx" ON "Invitation"("email");

CREATE UNIQUE INDEX "Region_code_key" ON "Region"("code");

CREATE UNIQUE INDEX "Guide_slug_key" ON "Guide"("slug");

CREATE UNIQUE INDEX "Guide_cityCode_key" ON "Guide"("cityCode");

CREATE UNIQUE INDEX "GuideItem_legacyKey_key" ON "GuideItem"("legacyKey");

CREATE INDEX "GuideItem_guideId_type_idx" ON "GuideItem"("guideId", "type");

CREATE INDEX "GuideItem_guideId_category_idx" ON "GuideItem"("guideId", "category");

CREATE INDEX "GuideItem_guideId_districtCode_idx" ON "GuideItem"("guideId", "districtCode");

CREATE INDEX "GuideItem_guideId_status_idx" ON "GuideItem"("guideId", "status");

CREATE UNIQUE INDEX "Feedback_ratingKey_key" ON "Feedback"("ratingKey");

CREATE INDEX "Feedback_entryId_kind_idx" ON "Feedback"("entryId", "kind");

ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Region" ADD CONSTRAINT "Region_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Region"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Guide" ADD CONSTRAINT "Guide_cityCode_fkey" FOREIGN KEY ("cityCode") REFERENCES "Region"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "GuideItem" ADD CONSTRAINT "GuideItem_guideId_fkey" FOREIGN KEY ("guideId") REFERENCES "Guide"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "GuideItem" ADD CONSTRAINT "GuideItem_districtCode_fkey" FOREIGN KEY ("districtCode") REFERENCES "Region"("code") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Feedback" ADD CONSTRAINT "Feedback_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "GuideItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Feedback" ADD CONSTRAINT "Feedback_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
