-- CreateEnum
CREATE TYPE "ServiceRequestType" AS ENUM ('WATER', 'NAPKINS', 'ASSISTANCE', 'BILL');

-- CreateEnum
CREATE TYPE "ServiceRequestStatus" AS ENUM ('OPEN', 'ACKNOWLEDGED', 'COMPLETED', 'DISMISSED');

-- CreateTable
CREATE TABLE "service_requests" (
    "id" TEXT NOT NULL,
    "restaurant_id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "request_type" "ServiceRequestType" NOT NULL,
    "status" "ServiceRequestStatus" NOT NULL DEFAULT 'OPEN',
    "notes" TEXT,
    "requested_by_guest_id" TEXT,
    "requested_by_staff_id" TEXT,
    "acknowledged_by_user_id" TEXT,
    "acknowledged_at" TIMESTAMP(3),
    "completed_by_user_id" TEXT,
    "completed_at" TIMESTAMP(3),
    "dismissed_by_user_id" TEXT,
    "dismissed_at" TIMESTAMP(3),
    "dismiss_reason" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "service_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "service_requests_restaurant_id_status_created_at_idx" ON "service_requests"("restaurant_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "service_requests_session_id_created_at_idx" ON "service_requests"("session_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "service_requests_id_restaurant_id_key" ON "service_requests"("id", "restaurant_id");

-- Partial unique index: at most one outstanding OPEN or ACKNOWLEDGED request of the same type per visit
CREATE UNIQUE INDEX "one_outstanding_service_request_per_type"
    ON "service_requests"("session_id", "request_type")
    WHERE "status" IN ('OPEN', 'ACKNOWLEDGED');

-- AddCheckConstraints
ALTER TABLE "service_requests"
    ADD CONSTRAINT "service_requests_version_positive_chk" CHECK ("version" >= 1),
    ADD CONSTRAINT "service_requests_actor_present_chk" CHECK ("requested_by_guest_id" IS NOT NULL OR "requested_by_staff_id" IS NOT NULL),
    ADD CONSTRAINT "service_requests_ack_metadata_chk" CHECK ("status" <> 'ACKNOWLEDGED' OR ("acknowledged_at" IS NOT NULL AND "acknowledged_by_user_id" IS NOT NULL)),
    ADD CONSTRAINT "service_requests_complete_metadata_chk" CHECK ("status" <> 'COMPLETED' OR ("completed_at" IS NOT NULL AND "completed_by_user_id" IS NOT NULL)),
    ADD CONSTRAINT "service_requests_dismiss_metadata_chk" CHECK ("status" <> 'DISMISSED' OR ("dismissed_at" IS NOT NULL AND "dismissed_by_user_id" IS NOT NULL AND "dismiss_reason" IS NOT NULL AND length(trim("dismiss_reason")) > 0));

-- AddForeignKey
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_restaurant_id_fkey" FOREIGN KEY ("restaurant_id") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_session_id_restaurant_id_fkey" FOREIGN KEY ("session_id", "restaurant_id") REFERENCES "dining_sessions"("id", "restaurant_id") ON DELETE RESTRICT ON UPDATE CASCADE;
