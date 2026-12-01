export const byOrder = <T extends { order?: number; name: string }>(a: T, b: T) =>
  (a.order ?? 0) - (b.order ?? 0) || String(a.name).localeCompare(String(b.name), 'fr');
