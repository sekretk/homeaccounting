-- Vehicle details (mileage at purchase, options). Real values (VINs etc.) are personal data and are
-- loaded through the operator import, never committed (ADR 0001/0002).
ALTER TABLE "vehicles" ADD COLUMN "purchase_mileage" INTEGER,
                       ADD COLUMN "options" TEXT;

-- Purchase date defaults to the first dated service record where it is unknown.
UPDATE "vehicles" v SET "purchase_date" = x.first
FROM (SELECT vehicle_id, MIN(date) AS first FROM vehicle_incidents WHERE date IS NOT NULL GROUP BY vehicle_id) x
WHERE x.vehicle_id = v.id AND v."purchase_date" IS NULL;
