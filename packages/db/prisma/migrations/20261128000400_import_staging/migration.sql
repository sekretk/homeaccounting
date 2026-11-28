-- CreateEnum
CREATE TYPE "ImportKind" AS ENUM ('expense', 'income');

-- CreateEnum
CREATE TYPE "ImportStatus" AS ENUM ('pending', 'imported', 'discarded');

-- CreateTable
CREATE TABLE "import_rows" (
    "id" SERIAL NOT NULL,
    "kind" "ImportKind" NOT NULL,
    "sheet" TEXT NOT NULL,
    "row_number" INTEGER NOT NULL,
    "date" TEXT,
    "description" TEXT,
    "amount" TEXT,
    "coefficient" TEXT,
    "category" TEXT,
    "counterparty" TEXT,
    "bank" TEXT,
    "project" TEXT,
    "tags" TEXT,
    "source" TEXT,
    "extra" JSONB,
    "raw" JSONB NOT NULL,
    "status" "ImportStatus" NOT NULL DEFAULT 'pending',
    "issues" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "expense_id" TEXT,
    "income_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "import_rows_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "import_mappings" (
    "kind" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "target_id" INTEGER,

    CONSTRAINT "import_mappings_pkey" PRIMARY KEY ("kind","value")
);

-- CreateIndex
CREATE UNIQUE INDEX "import_rows_expense_id_key" ON "import_rows"("expense_id");

-- CreateIndex
CREATE UNIQUE INDEX "import_rows_income_id_key" ON "import_rows"("income_id");

-- CreateIndex
CREATE INDEX "import_rows_status_idx" ON "import_rows"("status");

-- CreateIndex
CREATE UNIQUE INDEX "import_rows_sheet_row_number_key" ON "import_rows"("sheet", "row_number");

