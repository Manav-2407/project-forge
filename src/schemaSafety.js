const ALLOWED_TYPES = new Set(['uuid', 'text', 'integer', 'boolean', 'numeric', 'date', 'timestamptz', 'jsonb'])
const MAX_TABLES = 50
const MAX_COLUMNS = 100

export function safeSqlIdentifier(value) {
  return String(value ?? '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/^[^a-z_]+/, '').replace(/^_+/, '').slice(0, 63) || 'new_table'
}

/** Validate untrusted schema data loaded from browser storage or a workspace backup. */
export function validateSchemaDraft(input) {
  if (!Array.isArray(input) || input.length < 1 || input.length > MAX_TABLES) {
    return { ok: false, error: 'A schema must contain between 1 and 50 tables.' }
  }
  const tableNames = new Set()
  const tableIds = new Set()
  const tables = []
  for (const rawTable of input) {
    if (!rawTable || typeof rawTable !== 'object' || Array.isArray(rawTable) || !Array.isArray(rawTable.columns) || rawTable.columns.length < 1 || rawTable.columns.length > MAX_COLUMNS) {
      return { ok: false, error: 'A table must contain between 1 and 100 columns.' }
    }
    const name = safeSqlIdentifier(rawTable.name)
    if (tableNames.has(name)) return { ok: false, error: 'Table names must be unique after SQL normalisation.' }
    tableNames.add(name)
    const tableId = typeof rawTable.id === 'string' && rawTable.id.trim() && rawTable.id.length <= 100 ? rawTable.id : name
    if (tableIds.has(tableId)) return { ok: false, error: 'Table IDs must be unique.' }
    tableIds.add(tableId)
    const columnNames = new Set()
    const columnIds = new Set()
    const columns = []
    let primaryCount = 0
    for (const rawColumn of rawTable.columns) {
      if (!rawColumn || typeof rawColumn !== 'object' || Array.isArray(rawColumn)) return { ok: false, error: 'A column entry is invalid.' }
      const columnName = safeSqlIdentifier(rawColumn.name)
      if (columnNames.has(columnName)) return { ok: false, error: 'Column names must be unique within each table after SQL normalisation.' }
      columnNames.add(columnName)
      const columnId = typeof rawColumn.id === 'string' && rawColumn.id.trim() && rawColumn.id.length <= 100 ? rawColumn.id : columnName
      if (columnIds.has(columnId)) return { ok: false, error: 'Column IDs must be unique within each table.' }
      columnIds.add(columnId)
      const primary = rawColumn.primary === true
      if (primary) primaryCount += 1
      columns.push({
        id: columnId,
        name: columnName,
        type: ALLOWED_TYPES.has(rawColumn.type) ? rawColumn.type : 'text',
        required: rawColumn.required === true || primary,
        primary,
      })
    }
    if (primaryCount > 1) return { ok: false, error: 'Each table can have only one primary key.' }
    tables.push({
      id: tableId,
      name,
      columns,
    })
  }
  return { ok: true, tables }
}

export function buildPostgresSql(tables) {
  const validation = validateSchemaDraft(tables)
  if (!validation.ok) return validation
  const sql = [
    '-- Project Forge schema draft',
    '-- Review and test this SQL before running it on a real database.',
    '',
    ...validation.tables.flatMap(table => [
      'create table if not exists public."' + table.name + '" (',
      ...table.columns.map((column, index) =>
        '  "' + column.name + '" ' + column.type +
        (column.primary ? ' primary key' : '') +
        (column.required && !column.primary ? ' not null' : '') +
        (index < table.columns.length - 1 ? ',' : ''),
      ),
      ');',
      '',
    ]),
  ].join('\n')
  return { ok: true, sql }
}
