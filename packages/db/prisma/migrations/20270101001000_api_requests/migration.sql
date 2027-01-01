-- Idempotency-Key support for POST /api/v1/* (ADR 0008).
CREATE TABLE "api_requests" (
    "user_id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "response" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "api_requests_pkey" PRIMARY KEY ("user_id","key")
);
ALTER TABLE "api_requests" ADD CONSTRAINT "api_requests_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
