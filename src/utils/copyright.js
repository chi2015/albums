// Copyright notices often arrive with "©" mangled into "?" (a lost encoding).
// Show those as "(c)": a leading "? " and every " ? " inside the text.
export const formatCopyright = (text = '') =>
	(text || '').replace(/^\? /, '(c) ').replace(/ \? /g, ' (c) ');
