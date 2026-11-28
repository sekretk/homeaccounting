-- Archived flags + source colors (Admin section)
ALTER TABLE "counterparties" ADD COLUMN "archived" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "income_sources" ADD COLUMN "archived" BOOLEAN NOT NULL DEFAULT false,
                             ADD COLUMN "color" TEXT;
UPDATE "income_sources" s SET "color" = (ARRAY[
  '#2563eb', '#16a34a', '#db2777', '#ea580c', '#7c3aed', '#0891b2',
  '#ca8a04', '#dc2626', '#4f46e5', '#059669', '#c026d3', '#65a30d'
])[((x.rn - 1) % 12) + 1]
FROM (SELECT id, row_number() OVER (ORDER BY id) AS rn FROM "income_sources") x
WHERE x.id = s.id;

-- Income currency, derived from which amounts are present in existing rows
ALTER TABLE "incomes" ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'RUB';
-- (a foreign amount means the income was received in that currency; amount_rub holds its ruble value)
UPDATE "incomes" SET "currency" = 'USD' WHERE "amount_usd" IS NOT NULL;
UPDATE "incomes" SET "currency" = 'UZS' WHERE "amount_uzs" IS NOT NULL AND "amount_usd" IS NULL;

-- Vehicle incidents share the counterparties dictionary with expenses
ALTER TABLE "vehicle_incidents" ADD COLUMN "counterparty_id" INTEGER;
INSERT INTO "counterparties" ("name")
SELECT DISTINCT ON (lower(trim(i."counterparty"))) trim(i."counterparty")
FROM "vehicle_incidents" i
WHERE trim(coalesce(i."counterparty", '')) <> ''
  AND NOT EXISTS (SELECT 1 FROM "counterparties" c WHERE lower(c."name") = lower(trim(i."counterparty")))
ON CONFLICT ("name") DO NOTHING;
UPDATE "vehicle_incidents" i SET "counterparty_id" = c."id"
FROM "counterparties" c
WHERE lower(c."name") = lower(trim(i."counterparty"));
ALTER TABLE "vehicle_incidents" DROP COLUMN "counterparty";
ALTER TABLE "vehicle_incidents" ADD CONSTRAINT "vehicle_incidents_counterparty_id_fkey"
  FOREIGN KEY ("counterparty_id") REFERENCES "counterparties"("id") ON DELETE SET NULL ON UPDATE CASCADE;
