-- Categories have at most two levels (root + sub-category). Anything nested deeper moves under its
-- top-level ancestor.
WITH RECURSIVE chain AS (
  SELECT id, parent_id, id AS root FROM categories WHERE parent_id IS NULL
  UNION ALL
  SELECT p.id, p.parent_id, c.root FROM categories p JOIN chain c ON p.parent_id = c.id
)
UPDATE categories p SET parent_id = chain.root
FROM chain
WHERE chain.id = p.id AND p.parent_id IS NOT NULL AND p.parent_id <> chain.root;
