# Frontend architecture

Workfora frontend is a multi-tenant HRMS SPA. Feature modules own domain behavior; shared folders hold only genuinely reusable infrastructure.

## Layering

```text
main → App → providers → router → layout → feature page → hooks/api → services
```

| Layer | Location | Owns |
|---|---|---|
| App shell | `src/app/` | layouts, router, auth provider, access rules |
| Features | `src/features/<domain>/` | pages, forms, domain hooks, API, schemas, types |
| UI primitives | `src/components/ui/` | `PageHeader`, `EmptyState`, `QueryState`, `AppDrawer` |
| List kit | `src/components/list/` | tables, toolbar, row/bulk actions, list hooks |
| Chrome | `src/components/shared/` | avatar, theme toggle, badges, brand mark |
| Platform | `src/services`, `src/lib`, `src/hooks`, `src/utils` | API client, theme, query client, generic helpers |
| Platform types | `src/types/` | `api`, `auth` contracts only |

## Feature conventions

| Size | Structure |
|---|---|
| Stub | Single page file until real CRUD exists |
| Medium | Flat `api.ts` / `hooks.ts` / `schemas.ts` (+ optional `components/`) |
| Mature | Prefer `pages/` + `components/`; split hooks only when a file exceeds ~200–250 lines |

Keep feature-specific logic inside the feature. Do not invent empty folders.

## List / CRUD stack

Canonical resource list composition:

`PageHeader` → `TableToolbar` → `QueryState` → `DataTable` → row/bulk actions → drawers

Shared mechanics live in `components/list`:

- `usePagedListState`, `useEditorDrawer`
- `BulkEditDrawer`, `ConfirmBulkDrawer`
- `settleBulk` / `bulkOutcomeNotice`
- `ReadOnlyResourcePage` for simple typed read lists
- `ApiListPage` is deprecated (stub modules only)

Columns, filters, forms, mutations, and permissions stay feature-specific.

Complex boards (attendance) and multi-step wizards stay custom.

## Imports

- Prefer `@/` path alias (`@/features/...`, `@/components/...`).
- Feature `index.ts` only for intentional public surfaces (usually route pages). Never create `features/index.ts`.
- Cross-feature imports use leaf paths to avoid circular barrels (`employees` ↔ `organization`).

## Types

- Domain DTOs live in the owning feature (`features/employees/types.ts`).
- Keep only platform contracts in `src/types` (`api`, `auth`).
- Zod schemas validate forms at runtime; TypeScript interfaces mirror API contracts.

## Permissions

UI gating uses `hasPermission` / route `ModuleAccess`. Backend authorization remains the source of truth.
