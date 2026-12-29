-- CreateTable
CREATE TABLE "GlowSpin" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "filters" TEXT NOT NULL DEFAULT '{}',
    "results" TEXT NOT NULL DEFAULT '[]',
    "saved" TEXT NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GlowSpin_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GlowSpin_createdAt_idx" ON "GlowSpin"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "GlowSpin_email_day_number_key" ON "GlowSpin"("email", "day", "number");

