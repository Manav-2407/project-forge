const EXTENSIONS = ['.tsx', '.ts', '.jsx', '.js', '.json', '.css']
const INDEX_FILES = EXTENSIONS.map(extension => 'index' + extension)

function normalisePath(path) {
  const segments = []
  for (const segment of String(path).replace(/\\/g, '/').split('/')) {
    if (!segment || segment === '.') continue
    if (segment === '..') {
      if (!segments.length) return null
      segments.pop()
    } else {
      segments.push(segment)
    }
  }
  return segments.join('/')
}

function resolveFilePath(importPath, importer, files) {
  if (!importPath.startsWith('./') && !importPath.startsWith('../')) return null
  const base = importer ? importer.split('/').slice(0, -1).join('/') : ''
  const candidate = normalisePath(base ? base + '/' + importPath : importPath)
  if (!candidate) return null
  const candidates = [candidate, ...EXTENSIONS.map(extension => candidate + extension), ...INDEX_FILES.map(name => candidate + '/' + name)]
  return candidates.find(path => Object.prototype.hasOwnProperty.call(files, path)) ?? null
}

export function createProjectFilePlugin(files) {
  return {
    name: 'forge-project-files',
    setup(build) {
      build.onResolve({ filter: /.*/ }, args => {
        if (args.kind === 'entry-point') {
          const entry = normalisePath(args.path)
          return entry && Object.prototype.hasOwnProperty.call(files, entry)
            ? { path: entry, namespace: 'forge-project' }
            : { errors: [{ text: 'Entry file "' + args.path + '" was not found in this project.' }] }
        }

        if (['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime'].includes(args.path)) { return { path: args.path, namespace: 'forge-react-runtime' } }
        if (args.namespace !== 'forge-project') return undefined
        if (!args.path.startsWith('./') && !args.path.startsWith('../')) {
          return { errors: [{ text: 'Package import "' + args.path + '" is not supported in the local browser bundler. Only relative project imports are allowed.' }] }
        }

        const resolved = resolveFilePath(args.path, args.importer, files)
        if (!resolved) return { errors: [{ text: 'Cannot resolve project import "' + args.path + '" from "' + args.importer + '". Check the path and file extension.' }] }
        return { path: resolved, namespace: 'forge-project' }
      })

      build.onLoad({ filter: /.*/, namespace: 'forge-react-runtime' }, args => {
        const exports = {
          'react': 'const React = globalThis.React; export default React; export const Children = React.Children, Component = React.Component, Fragment = React.Fragment, Profiler = React.Profiler, PureComponent = React.PureComponent, StrictMode = React.StrictMode, Suspense = React.Suspense, cloneElement = React.cloneElement, createContext = React.createContext, createElement = React.createElement, createFactory = React.createFactory, createRef = React.createRef, forwardRef = React.forwardRef, isValidElement = React.isValidElement, lazy = React.lazy, memo = React.memo, startTransition = React.startTransition, useCallback = React.useCallback, useContext = React.useContext, useDebugValue = React.useDebugValue, useDeferredValue = React.useDeferredValue, useEffect = React.useEffect, useId = React.useId, useImperativeHandle = React.useImperativeHandle, useInsertionEffect = React.useInsertionEffect, useLayoutEffect = React.useLayoutEffect, useMemo = React.useMemo, useReducer = React.useReducer, useRef = React.useRef, useState = React.useState, useSyncExternalStore = React.useSyncExternalStore, useTransition = React.useTransition, version = React.version;',
          'react-dom': 'const ReactDOM = globalThis.ReactDOM; export default ReactDOM; export const createPortal = ReactDOM.createPortal, flushSync = ReactDOM.flushSync, version = ReactDOM.version;',
          'react-dom/client': 'const ReactDOM = globalThis.ReactDOM; export const createRoot = ReactDOM.createRoot, hydrateRoot = ReactDOM.hydrateRoot;',
          'react/jsx-runtime': 'const React = globalThis.React; const jsx = (type, props, key) => React.createElement(type, { ...props, key }); const jsxs = jsx; export const Fragment = React.Fragment; export { jsx, jsxs };',
          'react/jsx-dev-runtime': 'const React = globalThis.React; const jsxDEV = (type, props, key) => React.createElement(type, { ...props, key }); export const Fragment = React.Fragment; export { jsxDEV };',
        }
        return { contents: exports[args.path], loader: 'js' }
      })
      build.onLoad({ filter: /.*/, namespace: 'forge-project' }, args => {
        const contents = files[args.path]
        if (typeof contents !== 'string') return { errors: [{ text: 'Project file "' + args.path + '" is missing or is not text.' }] }
        const extension = args.path.slice(args.path.lastIndexOf('.')).toLowerCase()
        const loader = extension === '.tsx' ? 'tsx' : extension === '.ts' ? 'ts' : extension === '.jsx' ? 'jsx' : extension === '.json' ? 'json' : extension === '.css' ? 'css' : 'js'
        return { contents, loader, resolveDir: args.path.split('/').slice(0, -1).join('/') }
      })
    },
  }
}

export function chooseProjectEntry(files, requestedEntry) {
  if (requestedEntry) {
    const entry = normalisePath(requestedEntry)
    return entry && Object.prototype.hasOwnProperty.call(files, entry) ? entry : null
  }
  const candidates = ['src/main.tsx', 'src/index.tsx', 'main.tsx', 'index.tsx', 'src/main.jsx', 'src/index.jsx', 'main.jsx', 'index.jsx', 'src/main.ts', 'src/index.ts', 'main.ts', 'index.ts', 'src/main.js', 'src/index.js', 'main.js', 'index.js']
  return candidates.find(path => Object.prototype.hasOwnProperty.call(files, path)) ?? null
}

export function validateBrowserBundleInputs(files) {
  if (!files || typeof files !== 'object' || Array.isArray(files)) return 'Project files are invalid.'
  const entries = Object.entries(files)
  if (entries.length > 100) return 'The browser bundler accepts up to 100 project files per build.'
  let totalBytes = 0
  for (const [path, content] of entries) {
    if (!normalisePath(path) || normalisePath(path) !== path || path.startsWith('/')) return 'Unsafe project path: "' + path + '".'
    if (typeof content !== 'string') return 'Project file "' + path + '" must contain text.'
    totalBytes += new TextEncoder().encode(content).length
  }
  if (totalBytes > 2 * 1024 * 1024) return 'Project files exceed the 2 MB browser bundling limit.'
  return null
}


/**
 * A deterministic freshness fingerprint for deciding whether a saved bundle
 * still matches the current project files. This is not a security hash.
 */
export function fingerprintProjectFiles(files) {
  const entries = Object.entries(files || {}).sort(([left], [right]) => left.localeCompare(right))
  let first = 0x811c9dc5
  let second = 0x9e3779b9
  let index = 0
  for (const [path, content] of entries) {
    const value = path + '\\0' + content + '\\0'
    for (let offset = 0; offset < value.length; offset += 1) {
      const code = value.charCodeAt(offset)
      first = Math.imul(first ^ code, 0x01000193)
      second = Math.imul(second ^ (code + index), 0x85ebca6b)
      index += 1
    }
  }
  return first.toString(16).padStart(8, '0') + second.toString(16).padStart(8, '0')
}
