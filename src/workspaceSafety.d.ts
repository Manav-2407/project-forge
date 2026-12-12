export type WorkspaceProject = {
  id: string
  name: string
  description: string
  kind: string
  updated: string
  initials: string
  tone: string
  progress: number
}

export type WorkspaceBackupResult =
  | { ok: true; projects: WorkspaceProject[]; storage: Record<string, string> }
  | { ok: false; error: string }

export function validateWorkspaceBackup(input: unknown): WorkspaceBackupResult
