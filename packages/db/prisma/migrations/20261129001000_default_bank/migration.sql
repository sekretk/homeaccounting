-- One bank can be the default (preselected in the add-expense form). Yandex starts as default.
ALTER TABLE "banks" ADD COLUMN "is_default" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX "banks_single_default" ON "banks" ("is_default") WHERE "is_default";
UPDATE "banks" SET "is_default" = true
WHERE id = (SELECT id FROM "banks" WHERE lower(name) IN ('yandex', 'яндекс') ORDER BY id LIMIT 1);
