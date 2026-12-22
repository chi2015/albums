import { formatCopyright } from "./copyright";

it('replaces a leading "? " with "(c) "', () => {
	expect(formatCopyright('? 2001 EMI')).toBe('(c) 2001 EMI');
});

it('replaces " ? " inside the text with " (c) "', () => {
	expect(formatCopyright('(P) 2001 EMI ? 2002 Parlophone')).toBe('(P) 2001 EMI (c) 2002 Parlophone');
	expect(formatCopyright('A ? B ? C')).toBe('A (c) B (c) C');
});

it('leaves other question marks alone', () => {
	expect(formatCopyright('Who? Records')).toBe('Who? Records');
	expect(formatCopyright('?2001 EMI')).toBe('?2001 EMI');
	expect(formatCopyright('EMI ?')).toBe('EMI ?');
});

it('handles empty values', () => {
	expect(formatCopyright('')).toBe('');
	expect(formatCopyright(null)).toBe('');
	expect(formatCopyright(undefined)).toBe('');
});
