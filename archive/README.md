# Archived legacy code (not built or deployed)

These folders are kept only for history. Nothing in the live app or backend imports them.

## `legacy_flutter_backend/`

Old standalone Express helper that lived inside `eventology_app/backend/`.
The single real backend is `eventology_backend/` (confirmed by
`architecture_specifications/SYSTEM_BLUEPRINT.md`).

## `packages/`

Standalone prototypes that were never imported by `eventology_backend/package.json`:
`@eventology/drawio-floorplan`, `@eventology/spatial-egress`, and
`@eventology/stage-cue-engine`.

The live deterministic implementations now live inside `eventology_backend/src/services/`:

- spatial/design planning and exporters: `src/services/design/`, `src/services/spatial/`
- egress and life-safety screening: `src/services/physics/` and design planning extras
- Run-of-Show and curfew compression: `src/services/logistics/`

`@eventology/mcp` stays in `packages/eventology-mcp` because it is the stdio bridge
referenced by the MCP connector documentation.
