-- AlterTable
ALTER TABLE "projects" ADD COLUMN "color" TEXT;

-- Backfill existing projects from the same palette the app uses (apps/web/src/lib/colors.ts),
-- cycling in id order so neighbours differ.
UPDATE "projects" p SET "color" = (ARRAY[
  '#2563eb', '#16a34a', '#db2777', '#ea580c', '#7c3aed', '#0891b2',
  '#ca8a04', '#dc2626', '#4f46e5', '#059669', '#c026d3', '#65a30d'
])[((x.rn - 1) % 12) + 1]
FROM (SELECT id, row_number() OVER (ORDER BY id) AS rn FROM "projects") x
WHERE x.id = p.id AND p."color" IS NULL;
