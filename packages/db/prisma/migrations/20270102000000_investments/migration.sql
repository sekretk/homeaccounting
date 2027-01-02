-- Investments page (ADR 0009)
CREATE TABLE "investment_months" (
    "month" TEXT NOT NULL,
    "input" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "dividends" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "note" TEXT,
    CONSTRAINT "investment_months_pkey" PRIMARY KEY ("month"),
    CONSTRAINT "investment_months_month_check" CHECK ("month" ~ '^\d{4}-(0[1-9]|1[0-2])$')
);

CREATE TABLE "investment_snapshots" (
    "id" SERIAL NOT NULL,
    "taken_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "portfolio" DECIMAL(14,2) NOT NULL,
    "surplus" DECIMAL(14,2) NOT NULL,
    "details" JSONB,
    CONSTRAINT "investment_snapshots_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "investment_snapshots_taken_at_key" ON "investment_snapshots"("taken_at");

CREATE TABLE "investment_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "mortgage_rate" DECIMAL(6,3) NOT NULL,
    "tax_refunds" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "last_attempt_at" TIMESTAMP(3),
    "last_error" TEXT,
    CONSTRAINT "investment_settings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "investment_settings_single_row" CHECK ("id" = 1)
);
