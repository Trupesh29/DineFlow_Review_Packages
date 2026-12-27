-- CreateTable
CREATE TABLE "foundation_baselines" (
    "id" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "applied_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "foundation_baselines_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "foundation_baselines_version_key" ON "foundation_baselines"("version");
