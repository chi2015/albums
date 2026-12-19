import { parseAlbumsCsv } from "./albumsCsv";

const URL = 'https://example.com/a.jpg';
const ITUNES = 'https://music.apple.com/album/1';

it('maps the seven columns', () => {
	const { rows, error } = parseAlbumsCsv(`Talk Talk,Spirit of Eden,1988,9,${URL},(P) 1988 EMI,${ITUNES}`);
	expect(error).toBe('');
	expect(rows).toEqual([{
		line: 1,
		album: { artist: 'Talk Talk', title: 'Spirit of Eden', year: '1988', month: '09', coverUrl: URL, copyright: '(P) 1988 EMI', itunesLink: ITUNES },
		error: ''
	}]);
});

it('accepts files without the itunes_link column', () => {
	const { rows } = parseAlbumsCsv(`A,T,2001,1,${URL},c`);
	expect(rows[0]).toMatchObject({ error: '', album: { copyright: 'c', itunesLink: '' } });
});

it('skips a BOM, the header and blank lines, and keeps real line numbers', () => {
	const { rows } = parseAlbumsCsv('\uFEFFArtist,Title,Year,Month,Cover,Copyright\r\n\r\nA,B,2001,01,,\r\nC,D,2002,Feb,,\r\n');
	expect(rows.map(r => [r.line, r.album.artist, r.album.month, r.error])).toEqual([[3, 'A', '01', ''], [4, 'C', '02', '']]);
});

it('handles quoted commas, escaped quotes, newlines and literal inch marks', () => {
	const { rows } = parseAlbumsCsv('"Earth, Wind & Fire", "The ""Best""",1978,11,,"a\nb"\nX,Blue 12" Mix,1983,3');
	expect(rows[0].album).toMatchObject({ artist: 'Earth, Wind & Fire', title: 'The "Best"', copyright: 'a\nb' });
	expect(rows[1]).toMatchObject({ line: 3, error: '', album: { title: 'Blue 12" Mix' } });
});

it.each([';', '\t'])('detects the %j delimiter', (d) => {
	const { rows } = parseAlbumsCsv(['Crosby, Stills', 'T', '1969', 'May', URL, 'c'].join(d));
	expect(rows[0]).toMatchObject({ error: '', album: { artist: 'Crosby, Stills', month: '05', copyright: 'c' } });
});

it.each([
	[',T,2001,1,,', /Artist/],
	['A,,2001,1,,', /Title/],
	['A,T,01,1,,', /Year/],
	['A,T,2001,13,,', /Month/],
	['A,T,2001,00,,', /Month/],
	['A,T,2001,1,cover.jpg,', /Cover link/],
	['A,T,2001,1,,c,music', /iTunes link/],
	[`A,T,2001,1,,c,${ITUNES},extra`, /Too many columns/]
])('reports a problem in %s', (line, message) => {
	expect(parseAlbumsCsv(line).rows[0].error).toMatch(message);
});

it('reports files that cannot be used', () => {
	expect(parseAlbumsCsv('').error).toMatch(/no albums/);
	expect(parseAlbumsCsv('artist,title,year,month,cover,copyright').error).toMatch(/no albums/);
	expect(parseAlbumsCsv('"A,T,2001,1').error).toMatch(/never closed/);
});
