// Like `values.includes(value)`, but also tells TypeScript that `value` is one
// of the list's items when it returns true.
export function isOneOf<T extends string>(values: readonly T[], value: string): value is T {
	return (values as readonly string[]).includes(value);
}
