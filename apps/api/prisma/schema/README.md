# Prisma schema

All models live in **one file**: `schema.prisma`. Prisma reads every `.prisma` file in this folder
as one schema, so the folder has only these files:

| File            | Contents                                     |
| --------------- | -------------------------------------------- |
| `base.prisma`   | generator + datasource only. No models here. |
| `schema.prisma` | every model and enum, one section per part   |

The migration history is in `../migrations`. Do not create new `.prisma` files.

## Rules

- Change **only your own part's models**. A change to another part's model needs that owner's "ok" in the PR.
- At most **one new migration per PR**. Never edit a migration that is already merged.
- A list field (`Something[]`) needs a matching `@relation(fields: [...], references: [...])` on the
  other side. Without it Prisma silently creates a hidden join table.

## How to change the schema

1. Start from the latest `develop`, then `pnpm install`.
2. Edit your part of `schema.prisma`, then check it: `pnpm db:validate`
3. Create the migration without applying it, and read the SQL:
   `pnpm db:migrate --name <reason> --create-only`
4. Apply it and regenerate the client: `pnpm db:migrate` then `pnpm db:generate`
5. Commit **both** `schema.prisma` and the new migration folder, then open a PR to `develop`.

If someone else merged a migration before you, delete your own unmerged migration folder,
rebase on `develop`, and create it again.

## Commands (run from the repo root)

```bash
pnpm db:validate        # check the schema is valid
pnpm db:generate        # regenerate the TypeScript client (needed after every pull with schema changes)
pnpm db:deploy          # apply the merged migrations to your database
pnpm db:migrate         # create/apply a migration on your LOCAL database
pnpm db:status          # show which migrations are applied
pnpm db:studio          # browse your data in the browser
```
