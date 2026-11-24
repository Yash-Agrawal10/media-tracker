import { describe, expect, it } from 'vitest';
import { isOneOf, isRecord } from './type-guards';

describe('isOneOf', () => {
	const colors = ['red', 'green'] as const;

	it('accepts values in the list', () => {
		expect(isOneOf(colors, 'red')).toBe(true);
	});

	it('rejects values not in the list', () => {
		expect(isOneOf(colors, 'blue')).toBe(false);
	});

	it('is case-sensitive', () => {
		expect(isOneOf(colors, 'Red')).toBe(false);
	});

	it('rejects inherited object keys', () => {
		expect(isOneOf(colors, 'toString')).toBe(false);
	});
});

describe('isRecord', () => {
	it('accepts plain objects', () => {
		expect(isRecord({ id: 1 })).toBe(true);
	});

	it('rejects null, which typeof reports as "object"', () => {
		expect(isRecord(null)).toBe(false);
	});

	it('rejects primitives', () => {
		expect(isRecord('text')).toBe(false);
		expect(isRecord(42)).toBe(false);
		expect(isRecord(undefined)).toBe(false);
	});

	// Callers check each field afterwards, so arrays passing is harmless.
	it('accepts arrays, since they are objects', () => {
		expect(isRecord([])).toBe(true);
	});
});
