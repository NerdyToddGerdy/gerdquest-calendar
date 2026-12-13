// Plain helpers for the Campaign JSON editor (kept out of the component files).

/** Whether `text` is JSON, and if not, the parser's reason. */
export function jsonStatus(text: string): { ok: true } | { ok: false; error: string } {
  if (!text.trim()) return { ok: false, error: 'it is empty' }
  try {
    JSON.parse(text)
    return { ok: true }
  } catch (e) {
    return { ok: false, error: (e as Error).message }
  }
}

/** A value as the editor shows it: two-space indents and a final newline, like the downloads. */
export const prettyJson = (data: unknown) => JSON.stringify(data, null, 2) + '\n'
