/** The backend limits source size in UTF-8 BYTES (Submissions:MaxSourceBytes), not characters. */
export function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function formatBytes(n: number): string {
  return n.toLocaleString('en-US');
}

/** Split for read-only code display, keeping empty lines. */
export function toLines(source: string): string[] {
  return source.replace(/\r\n?/g, '\n').split('\n');
}

/** Up to two uppercase initials for avatar badges. */
export function studentInitials(displayName: string | null | undefined): string {
  const name = displayName?.trim() ?? '';
  return (name.split(/\s+/).map((p) => p[0]).slice(0, 2).join('') || '?').toUpperCase();
}
