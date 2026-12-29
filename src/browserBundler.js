import * as esbuild from 'esbuild-wasm'
import wasmUrl from 'esbuild-wasm/esbuild.wasm?url'
import { chooseProjectEntry, createProjectFilePlugin, validateBrowserBundleInputs } from './browserBundlerCore.js'

let initialisation

async function ensureInitialised() {
  if (!initialisation) {
    initialisation = esbuild.initialize({ wasmURL: wasmUrl }).catch(error => {
      initialisation = undefined
      throw error
    })
  }
  await initialisation
}

export async function bundleBrowserProject(files, requestedEntry) {
  const invalid = validateBrowserBundleInputs(files)
  if (invalid) return { ok: false, version: esbuild.version, outputs: [], diagnostics: [{ text: invalid }] }

  const entryPoint = chooseProjectEntry(files, requestedEntry)
  if (!entryPoint) {
    return {
      ok: false,
      version: esbuild.version,
      outputs: [],
      diagnostics: [{ text: requestedEntry ? `Entry file "${requestedEntry}" was not found.` : 'Add src/main.ts, src/index.ts, main.ts or index.ts to choose a project entry point.' }],
    }
  }

  try {
    await ensureInitialised()
    const result = await esbuild.build({
      absWorkingDir: '/',
      entryPoints: [entryPoint],
      bundle: true,
      write: false,
      outfile: '/forge-bundle.js',
      format: 'iife',
      platform: 'browser',
      target: ['es2020'],
      jsx: 'transform',
      jsxFactory: 'React.createElement',
      jsxFragment: 'React.Fragment',
      logLevel: 'silent',
      legalComments: 'none',
      plugins: [createProjectFilePlugin(files)],
    })
    return {
      ok: result.errors.length === 0,
      version: esbuild.version,
      outputs: result.outputFiles.map(file => ({
        path: file.path.split('/').pop() || 'bundle.js',
        content: file.text,
      })),
      diagnostics: [...result.errors, ...result.warnings].map(item => ({
        text: item.text,
        file: item.location?.file,
        line: item.location?.line,
        column: item.location?.column,
      })),
    }
  } catch (error) {
    return {
      ok: false,
      version: esbuild.version,
      outputs: [],
      diagnostics: [{ text: error instanceof Error ? error.message : 'The browser bundler could not complete this build.' }],
    }
  }
}
