export interface Option<T> { value: T | ''; label: string }

// A select must show what its value really is: when the value is not offered, show « Choisir… ».
export function optionsWithCurrent<T>(options: { value: T; label: string }[], value: unknown): Option<T>[] {
  return options.some((o) => String(o.value) === String(value ?? '')) ? options : [{ value: '', label: 'Choisir…' }, ...options];
}
