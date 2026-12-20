import { MONTHS, pad2 } from "./months";

// Column order is fixed: artist, title, year, month, copyright, itunes_link.
export const CSV_COLUMNS = ['artist', 'title', 'year', 'month', 'copyright', 'itunes_link'];

// Excel exports with ";" in locales where "," is the decimal separator.
const DELIMITERS = [',', ';', '\t'];

// Quote-aware CSV reader. Returns [{ line, cells }], where `line` is the 1-based line the
// record starts on. A quote only opens a quoted value at the start of a cell, so that
// unquoted values such as `Blue Monday 12" Mix` stay intact.
const parseRecords = (text, delimiter) => {
	const records = [];
	let cells = [];
	let cell = '';
	let quoted = false;
	let line = 1;
	let startLine = 1;

	const endCell = () => { cells.push(cell.trim()); cell = ''; };
	const endRecord = () => {
		endCell();
		if (cells.some(Boolean)) records.push({ line: startLine, cells });
		cells = [];
	};

	for (let i = 0; i < text.length; i++) {
		const ch = text[i];
		if (ch === '\n') line++;
		if (quoted) {
			if (ch !== '"') cell += ch;
			else if (text[i + 1] === '"') { cell += '"'; i++; }
			else quoted = false;
		} else if (ch === '"' && !cell.trim()) {
			cell = '';
			quoted = true;
		} else if (ch === delimiter) {
			endCell();
		} else if (ch === '\n') {
			endRecord();
			startLine = line;
		} else {
			cell += ch;
		}
	}
	endRecord();
	return { records, unclosedQuote: quoted };
};

// Accepts 1, 01, Jan or January. Returns "01"–"12", or '' when not recognised.
const parseMonth = (value) => {
	if (/^\d{1,2}$/.test(value)) {
		const n = parseInt(value, 10);
		return n >= 1 && n <= 12 ? pad2(n) : '';
	}
	const name = value.toLowerCase();
	const found = MONTHS.find(m => m.short.toLowerCase() === name || m.long.toLowerCase() === name);
	return found ? pad2(found.num) : '';
};

const toRow = ({ line, cells }) => {
	const [artist = '', title = '', year = '', month = '', copyright = '', itunesLink = ''] = cells;
	const parsedMonth = parseMonth(month);
	const problems = [];
	if (cells.slice(CSV_COLUMNS.length).some(Boolean)) {
		problems.push('Too many columns: put values containing the separator in double quotes');
	} else {
		if (!artist) problems.push('Artist is missing');
		if (!title) problems.push('Title is missing');
		if (!/^\d{4}$/.test(year)) problems.push('Year must be 4 digits');
		if (!parsedMonth) problems.push('Month must be 1–12 or a month name');
		// Most likely a file in the old format, where the cover link came before the copyright.
		if (/^https?:\/\//i.test(copyright)) problems.push('Copyright is a link: remove the cover link column from the file');
		if (itunesLink && !/^https?:\/\//i.test(itunesLink)) problems.push('iTunes link must start with http(s)://');
	}
	return {
		line,
		album: { artist, title, year, month: parsedMonth || month, copyright, itunesLink },
		error: problems.join('. ')
	};
};

const isHeader = ({ cells }) => /^artist$/i.test(cells[0]) && !/\d/.test(cells[2] || '');

// Files in the old format have a cover link column, which is no longer used. Without a header
// it can't be recognised, and toRow reports it instead.
const dropCoverColumn = (header, records) => {
	const index = header.cells.findIndex(c => /^(album[ _]?)?cover\b|cover$/i.test(c));
	return index < 0 ? records : records.map(r => ({ ...r, cells: r.cells.filter((c, i) => i !== index) }));
};

// Returns { rows, error }. `error` is a problem with the file as a whole; problems with
// individual rows are reported in each row's own `error`.
export const parseAlbumsCsv = (text) => {
	const source = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
	// The right delimiter is the one that splits the first record into the most cells.
	const { records, unclosedQuote } = DELIMITERS
		.map(d => parseRecords(source, d))
		.reduce((best, next) => {
			const width = r => (r.records[0] ? r.records[0].cells.length : 0);
			return width(next) > width(best) ? next : best;
		});

	if (unclosedQuote) return { rows: [], error: 'The file has an opening double quote that is never closed.' };
	const data = records.length && isHeader(records[0]) ? dropCoverColumn(records[0], records.slice(1)) : records;
	if (!data.length) return { rows: [], error: 'The file has no albums in it.' };
	return { rows: data.map(toRow), error: '' };
};
