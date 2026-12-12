import test from 'node:test'
import assert from 'node:assert/strict'
import { buildPostgresSql, safeSqlIdentifier, validateSchemaDraft } from './schemaSafety.js'

const schema = [{ id: 'users', name: 'Users', columns: [
  { id: 'id', name: 'ID', type: 'uuid', required: true, primary: true },
  { id: 'email', name: 'Email Address', type: 'text', required: true, primary: false },
] }]

test('normalises identifiers to safe PostgreSQL names', () => {
  assert.equal(safeSqlIdentifier('  User Email! '), 'user_email_')
  assert.equal(safeSqlIdentifier('123 table'), 'table')
  assert.equal(safeSqlIdentifier(''), 'new_table')
})

test('accepts a valid schema and emits quoted PostgreSQL SQL', () => {
  const result = buildPostgresSql(schema)
  assert.equal(result.ok, true)
  if (result.ok) {
    assert.match(result.sql, /create table if not exists public\."users"/)
    assert.match(result.sql, /"email_address" text not null/)
    assert.match(result.sql, /"id" uuid primary key/)
  }
})

test('rejects empty, oversized and malformed schema structures', () => {
  assert.equal(validateSchemaDraft([]).ok, false)
  assert.equal(validateSchemaDraft(Array.from({ length: 51 }, (_, i) => ({ name: 't' + i, columns: [{ name: 'id' }] }))).ok, false)
  assert.equal(validateSchemaDraft([{ name: 'users', columns: [] }]).ok, false)
})

test('rejects duplicate table and column names after normalisation', () => {
  const duplicateTables = [...schema, { ...schema[0], id: 'other', name: 'users' }]
  assert.match(validateSchemaDraft(duplicateTables).error, /Table names must be unique/)
  const duplicateColumns = [{ ...schema[0], columns: [...schema[0].columns, { id: 'other', name: 'email-address', type: 'text' }] }]
  assert.match(validateSchemaDraft(duplicateColumns).error, /Column names must be unique/)
})

test('allows at most one primary key per table and restricts data types', () => {
  const multiplePrimary = [{ ...schema[0], columns: schema[0].columns.map(column => ({ ...column, primary: true })) }]
  assert.match(validateSchemaDraft(multiplePrimary).error, /only one primary key/)
  const unknownType = [{ ...schema[0], columns: [{ ...schema[0].columns[0], type: 'text; drop table users' }] }]
  const result = validateSchemaDraft(unknownType)
  assert.equal(result.ok, true)
  if (result.ok) assert.equal(result.tables[0].columns[0].type, 'text')
})

test('normalises and bounds table and column identifiers', () => {
  const longName = 'x'.repeat(100)
  const result = validateSchemaDraft([{ name: longName, columns: [{ name: 'id', type: 'uuid', primary: true }] }])
  assert.equal(result.ok, true)
  if (result.ok) assert.equal(result.tables[0].name.length, 63)
})

test('rejects duplicate table and column IDs', () => {
  const duplicateTableIds = [...schema, { ...schema[0], name: 'orders' }]
  assert.match(validateSchemaDraft(duplicateTableIds).error, /Table IDs must be unique/)
  const duplicateColumnIds = [{ ...schema[0], columns: [...schema[0].columns, { ...schema[0].columns[1], name: 'phone' }] }]
  assert.match(validateSchemaDraft(duplicateColumnIds).error, /Column IDs must be unique/)
})
