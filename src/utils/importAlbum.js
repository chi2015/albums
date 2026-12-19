import superagent from "superagent";
import { serverUrlNew } from "../config";

const COVER_TIMEOUT_MS = 20000;
// Longer than the server's own 25 s limit for storing a cover, so its answer arrives first.
const SAVE_TIMEOUT_MS = 60000;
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

const save = (album, pass, cover) => {
	const req = superagent.post(serverUrlNew).timeout(SAVE_TIMEOUT_MS);
	req.field('action', 'add');
	req.field('year', album.year);
	req.field('month', album.month);
	req.field('artist', album.artist);
	req.field('title', album.title);
	req.field('itunes_link', album.itunesLink);
	req.field('copyright', album.copyright);
	req.field('pass', pass);
	if (cover) req.attach('cover', cover, 'cover');
	return req;
};

// Adds one album. `onStep` is called with a description of each step as it starts.
// Resolves to { status, message }:
//   done          added (message is set if the cover had to be left out)
//   failed        not added, safe to retry
//   unknown       no usable answer from the server, so the album may have been added
//   wrongPassword not added, and no other album would be either
export const importAlbum = async (album, { pass, allowMissingCover, onStep }) => {
	let cover = null;
	let message = '';
	if (album.coverUrl) {
		onStep('Downloading cover…');
		try {
			cover = await downloadCover(album.coverUrl);
		} catch (e) {
			if (!allowMissingCover) return { status: 'failed', message: e.message };
			message = 'Added without cover';
		}
	}

	try {
		onStep(cover ? 'Saving album and cover…' : 'Saving album…');
		let { body } = await save(album, pass, cover);
		// The server stores the cover first, so after this error the album has not been added.
		if (cover && allowMissingCover && body && /^Error uploading file/.test(body.error)) {
			message = 'Added without cover';
			onStep('Saving album without cover…');
			({ body } = await save(album, pass, null));
		}
		if (body && body.ok) return { status: 'done', message };
		if (body && body.error === 'Wrong password') return { status: 'wrongPassword', message: body.error };
		if (body && body.error) return { status: 'failed', message: body.error };
	} catch (e) {
		if (e.status >= 400 && e.status < 500) return { status: 'failed', message: `Rejected by the server (HTTP ${e.status})` };
	}
	return { status: 'unknown', message: 'No answer from the server. Check the catalog before adding this album again' };
};
