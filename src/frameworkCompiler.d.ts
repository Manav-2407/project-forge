export type FrameworkDiagnostic = { file: string; line: number; code: string; message: string }
export type FrameworkOutput = { path: string; content: string }
export type FrameworkCompileResult = { ok: boolean; compilerVersion: string; outputs: FrameworkOutput[]; diagnostics: FrameworkDiagnostic[] }
export function compileFrameworkFiles(files: Record<string, string>): FrameworkCompileResult
