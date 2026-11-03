-- CreateTable
CREATE TABLE "user_withdrawals" (
    "id" UUID NOT NULL,
    "reason" TEXT,
    "days_used" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_withdrawals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "user_withdrawals_created_at_idx" ON "user_withdrawals"("created_at");
