INSERT INTO "Classification" ("id", "name", "description", "createdAt")
VALUES (
  'cat-4',
  'Supplies',
  'Office and operational consumable supplies',
  NOW()
)
ON CONFLICT ("name") DO NOTHING;
