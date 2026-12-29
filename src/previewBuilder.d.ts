export function makePreviewDocument(
  files: Record<string, string>,
  bundledOutputs?: Array<{ path: string; content: string }>,
  runtimeScripts?: string[],
): string
