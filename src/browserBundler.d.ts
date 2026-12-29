export type BrowserBundleDiagnostic = {
  text: string
  file?: string
  line?: number
  column?: number
}

export type BrowserBundleOutput = {
  path: string
  content: string
}

export type BrowserBundleResult = {
  ok: boolean
  version: string
  outputs: BrowserBundleOutput[]
  diagnostics: BrowserBundleDiagnostic[]
}

export function bundleBrowserProject(
  files: Record<string, string>,
  requestedEntry?: string,
): Promise<BrowserBundleResult>
