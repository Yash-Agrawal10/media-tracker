import { describe, expect, it } from 'vitest';
import { textField } from './form-data';

describe('textField', () => {
	it('returns the raw text, without trimming', () => {
		const formData = new FormData();
		formData.set('notes', '  hello  ');
		expect(textField(formData, 'notes')).toBe('  hello  ');
	});

	it('returns an empty string for an empty field', () => {
		const formData = new FormData();
		formData.set('notes', '');
		expect(textField(formData, 'notes')).toBe('');
	});

	it('returns undefined for a missing field', () => {
		expect(textField(new FormData(), 'notes')).toBeUndefined();
	});

	it('returns undefined for a file upload', () => {
		const formData = new FormData();
		formData.set('notes', new File(['data'], 'notes.txt'));
		expect(textField(formData, 'notes')).toBeUndefined();
	});
});
