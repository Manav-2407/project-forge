export type SchemaColumn = { id: string; name: string; type: string; required: boolean; primary: boolean }
export type SchemaTable = { id: string; name: string; columns: SchemaColumn[] }
export type SchemaValidationResult =
  | { ok: true; tables: SchemaTable[] }
  | { ok: false; error: string }
export type SqlBuildResult =
  | { ok: true; sql: string }
  | { ok: false; error: string }
export function safeSqlIdentifier(value: unknown): string
export function validateSchemaDraft(input: unknown): SchemaValidationResult
export function buildPostgresSql(tables: unknown): SqlBuildResult
