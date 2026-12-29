export function normalizePublishChecklist(value, itemCount) {
  if (!Number.isSafeInteger(itemCount) || itemCount < 0 || itemCount > 100) return []
  if (!Array.isArray(value)) return Array.from({ length: itemCount }, () => false)
  return Array.from({ length: itemCount }, (_, index) => value[index] === true)
}

export function readPublishChecklist(storage, key, itemCount) {
  try {
    const raw = storage.getItem(key)
    return normalizePublishChecklist(raw === null ? null : JSON.parse(raw), itemCount)
  } catch {
    return normalizePublishChecklist(null, itemCount)
  }
}
