/** The field's raw text. Undefined if it's missing or not text (e.g. a file upload). */
export function textField(formData: FormData, name: string): string | undefined {
	const value = formData.get(name);
	return typeof value === 'string' ? value : undefined;
}
