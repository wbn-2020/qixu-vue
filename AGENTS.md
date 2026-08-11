# qixu-vue Development Rules

## Scope

- Implement the active product version only.
- V2 and V3 routes stay hidden until their backend contracts are implemented and verified.
- The design reference is `C:\AI\qixu\原型图\index.html`; it is not a runtime dependency.

## Structure

- `src/api`: the only place that performs HTTP requests.
- `src/types`: API and domain-facing TypeScript contracts.
- `src/stores`: shell state, theme state, and cross-route session state only.
- `src/views`: route composition and orchestration.
- `src/components/ui`: reusable primitives.
- `src/components/<domain>`: reusable domain components.

Business data must come from APIs. Do not add static arrays that imitate persisted projects,
tasks, knowledge, career, learning, or analytics data.

## UI Requirements

- Every data surface supports loading, empty, error, success, and disabled states.
- Use Lucide icons for recognizable actions.
- Keep product typography compact and fixed; do not use viewport-scaled display text.
- Cards use a maximum 8px radius and are not nested.
- Motion communicates state, respects `prefers-reduced-motion`, and does not delay page use.
- Support keyboard navigation and 390px through 1440px viewports without overlapping controls.

## API Requirements

- All calls use `src/api/client.ts`.
- IDs remain strings.
- Writes use an `Idempotency-Key` when supported.
- Updates send `expectedVersion`.
- Display the server error message and retain the trace ID for diagnostics.
- Do not cache credentials, full sensitive content, or file paths in local storage.

## Verification

- Run `npm run build` after frontend changes.
- Validate route changes, API error states, empty states, and responsive layout.
- Use browser screenshots before considering a user-facing version complete.
