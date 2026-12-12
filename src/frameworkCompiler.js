import * as tsModule from 'typescript'

function resolveTypeScriptApi(root) {
  const seen = new Set()
  function visit(candidate, depth) {
    if (!candidate || (typeof candidate !== 'object' && typeof candidate !== 'function') || seen.has(candidate) || depth > 4) return null
    seen.add(candidate)
    if (typeof candidate.transpileModule === 'function' && typeof candidate.flattenDiagnosticMessageText === 'function') return candidate
    for (const key of Object.keys(candidate)) {
      let value
      try { value = candidate[key] } catch { continue }
      const found = visit(value, depth + 1)
      if (found) return found
    }
    return null
  }
  return visit(root, 0)
}

const ts = resolveTypeScriptApi(tsModule)
if (!ts) throw new Error('The TypeScript compiler API could not be loaded in this environment.')

const MAX_FILES = 100
const MAX_SOURCE_BYTES = 2 * 1024 * 1024
const SOURCE_EXTENSION = /\.(tsx?|jsx?)$/i

function outputPath(path) {
  return path.replace(/\.(tsx?|jsx)$/i, '.js')
}

function diagnosticMessage(diagnostic) {
  return ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')
}

export function compileFrameworkFiles(files) {
  if (!files || typeof files !== 'object' || Array.isArray(files)) {
    throw new Error('Project files are invalid.')
  }

  const sources = Object.entries(files).filter(([path, content]) =>
    SOURCE_EXTENSION.test(path) && !/\.d\.ts$/i.test(path) && typeof content === 'string'
  )
  if (!sources.length) {
    return { ok: false, compilerVersion: ts.version, outputs: [], diagnostics: [{ file: 'Project', line: 0, code: 'NO_SOURCE', message: 'Add a .ts, .tsx, .js or .jsx source file before compiling.' }] }
  }
  if (sources.length > MAX_FILES) {
    return { ok: false, compilerVersion: ts.version, outputs: [], diagnostics: [{ file: 'Project', line: 0, code: 'FILE_LIMIT', message: `The compiler accepts up to ${MAX_FILES} source files per build.` }] }
  }

  const totalBytes = sources.reduce((total, [, content]) => total + new TextEncoder().encode(content).length, 0)
  if (totalBytes > MAX_SOURCE_BYTES) {
    return { ok: false, compilerVersion: ts.version, outputs: [], diagnostics: [{ file: 'Project', line: 0, code: 'SIZE_LIMIT', message: 'Source files exceed the 2 MB compilation limit.' }] }
  }

  const outputs = []
  const diagnostics = []
  for (const [file, source] of sources) {
    const result = ts.transpileModule(source, {
      fileName: file,
      reportDiagnostics: true,
      compilerOptions: {
        target: 9, // TypeScript ScriptTarget.ES2022

        module: 99, // TypeScript ModuleKind.ESNext

        jsx: 4, // TypeScript JsxEmit.ReactJSX

        jsxImportSource: 'react',
        sourceMap: false,
        inlineSourceMap: false,
        removeComments: false,
      },
    })
    for (const item of result.diagnostics || []) {
      const position = item.start == null ? null : ts.getLineAndCharacterOfPosition(ts.createSourceFile(file, source, 99), item.start)
      diagnostics.push({
        file,
        line: position ? position.line + 1 : 0,
        code: `TS${item.code}`,
        message: diagnosticMessage(item),
      })
    }
    if (!(result.diagnostics || []).some(item => item.category === 1)) {
      outputs.push({ path: outputPath(file), content: result.outputText })
    }
  }
  return { ok: diagnostics.length === 0, compilerVersion: ts.version, outputs, diagnostics }
}
