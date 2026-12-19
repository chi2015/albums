import superagent from "superagent";
import { serverUrlNew } from "../config";

const COVER_TIMEOUT_MS = 30000;
// Vercel rejects request bodies over 4.5 MB; leave room for the other fields.
const MAX_COVER_BYTES = 4.4 * 1024 * 1024;
const COVER_TYPES = /^image\/(jpe?g|png|gif|webp)\b/i;

// The browser downloads the cover, so the host has to allow cross-origin requests (CORS).
const downloadCover = async (url) => {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), COVER_TIMEOUT_MS);
	let response, blob;
	try {
		response = await fetch(url, { signal: controller.signal });
		blob = await response.blob();
	} catch (e) {
		throw new Error('Cover could not be downloaded: the link is broken or its site blocks downloads');
	} finally {
		clearTimeout(timer);
	}
	if (!response.ok) throw new Error(`Cover could not be downloaded (HTTP ${response.status})`);
	if (!blob.size || !COVER_TYPES.test(blob.type)) throw new Error('Cover link is not a JPG, PNG, GIF or WebP image');
	if (blob.size > MAX_COVER_BYTES) throw new Error('Cover image is too large (over 4.4 MB)');
	return blob;
};

// Adds one album. Resolves to { status, message }:
//   done          added (message is set if the cover had to be left out)
//   failed        not added, safe to retry
//   unknown       no usable answer from the server, so the album may have been added
//   wrongPassword not added, and no other album would be either
export const importAlbum = async (album, { pass, allowMissingCover }) => {
	let cover = null;
	let message = '';
	if (album.coverUrl) {
		try {
			cover = await downloadCover(album.coverUrl);
		} catch (e) {
			if (!allowMissingCover) return { status: 'failed', message: e.message };
			message = 'Added without cover';
		}
	}

	const req = superagent.post(serverUrlNew);
	req.field('action', 'add');
	req.field('year', album.year);
	req.field('month', album.month);
	req.field('artist', album.artist);
	req.field('title', album.title);
	req.field('itunes_link', '');
	req.field('copyright', album.copyright);
	req.field('pass', pass);
	if (cover) req.attach('cover', cover, 'cover');

	try {
		const { body } = await req;
		if (body && body.ok) return { status: 'done', message };
		if (body && body.error === 'Wrong password') return { status: 'wrongPassword', message: body.error };
		if (body && body.error) return { status: 'failed', message: body.error };
	} catch (e) {
		if (e.status >= 400 && e.status < 500) return { status: 'failed', message: `Rejected by the server (HTTP ${e.status})` };
	}
	return { status: 'unknown', message: 'No answer from the server. Check the catalog before adding this album again' };
};
