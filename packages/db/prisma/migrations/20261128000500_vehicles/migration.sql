-- AlterTable
ALTER TABLE "expenses" ADD COLUMN     "incident_id" INTEGER;

-- CreateTable
CREATE TABLE "vehicles" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'car',
    "model" TEXT,
    "vin" TEXT,
    "color" TEXT,
    "purchase_date" DATE,
    "purchase_price" DECIMAL(14,2),
    "current_price" DECIMAL(14,2),
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vehicles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vehicle_incidents" (
    "id" SERIAL NOT NULL,
    "vehicle_id" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'done',
    "date" DATE,
    "mileage" INTEGER,
    "title" TEXT NOT NULL,
    "parts_cost" DECIMAL(14,2),
    "labor_cost" DECIMAL(14,2),
    "total" DECIMAL(14,2),
    "counterparty" TEXT,
    "comment" TEXT,
    "source_sheet" TEXT,
    "source_row" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vehicle_incidents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_name_key" ON "vehicles"("name");

-- CreateIndex
CREATE INDEX "vehicle_incidents_vehicle_id_date_idx" ON "vehicle_incidents"("vehicle_id", "date");

-- CreateIndex
CREATE UNIQUE INDEX "vehicle_incidents_source_sheet_source_row_key" ON "vehicle_incidents"("source_sheet", "source_row");

-- CreateIndex
CREATE INDEX "expenses_incident_id_idx" ON "expenses"("incident_id");

-- AddForeignKey
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_incident_id_fkey" FOREIGN KEY ("incident_id") REFERENCES "vehicle_incidents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vehicle_incidents" ADD CONSTRAINT "vehicle_incidents_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

