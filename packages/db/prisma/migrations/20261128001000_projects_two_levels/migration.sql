-- Projects have at most two levels (root + sub-project). Anything nested deeper moves under its
-- top-level ancestor. (Categories are unaffected.)
WITH RECURSIVE chain AS (
  SELECT id, parent_id, id AS root FROM projects WHERE parent_id IS NULL
  UNION ALL
  SELECT p.id, p.parent_id, c.root FROM projects p JOIN chain c ON p.parent_id = c.id
)
UPDATE projects p SET parent_id = chain.root
FROM chain
WHERE chain.id = p.id AND p.parent_id IS NOT NULL AND p.parent_id <> chain.root;
