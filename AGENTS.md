# AGENTS.md — MuscleBuilder conventions

## Architecture

- **Domain** (`apps/api/src/musclebuilder/domain/`): frozen pydantic models, no I/O
- **Application** (`application/`): pure functions — use cases take inputs, return new values
- **Ports** (`ports/`): `typing.Protocol` interfaces
- **Adapters** (`adapters/inbound/`, `adapters/outbound/`): HTTP, DB, AI, S3, Redis

No service classes with mutable state. Side effects only in adapters.

## Adding a feature slice

1. Add domain model in `domain/`
2. Add pure use case in `application/`
3. Define port in `ports/` if new I/O needed
4. Implement adapter
5. Add thin FastAPI router in `adapters/inbound/http/`
6. Add frontend feature in `apps/web/src/features/<name>/`
7. Add page in `apps/web/src/app/`

## Frontend

- Server state: `@tanstack/react-query`
- Client UI state: `zustand` (`core/store.ts`)
- Forms: `react-hook-form` + zod from `@musclebuilder/shared`
- 3D: react-three-fiber; two-model avatar (Anatomy + Workout)

## Types

Pydantic models are source of truth. OpenAPI → `packages/shared/src/api.gen.ts` via `make openapi`. Zod schemas hand-authored in `packages/shared/src/schemas/` with CI drift check.

## Commits

Conventional commits. Run `make lint` + `make typecheck` + `make test` before PR.
