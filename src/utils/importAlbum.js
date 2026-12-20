import superagent from "superagent";
import { serverUrlNew } from "../config";

const SAVE_TIMEOUT_MS = 30000;

// Adds one album. Resolves to { status, message }:
//   done          added
//   failed        not added, safe to retry
//   unknown       no usable answer from the server, so the album may have been added
//   wrongPassword not added, and no other album would be either
export const importAlbum = async (album, pass) => {
	const req = superagent.post(serverUrlNew).timeout(SAVE_TIMEOUT_MS);
	req.field('action', 'add');
	req.field('year', album.year);
	req.field('month', album.month);
	req.field('artist', album.artist);
	req.field('title', album.title);
	req.field('itunes_link', album.itunesLink);
	req.field('copyright', album.copyright);
	req.field('pass', pass);

	try {
		const { body } = await req;
		if (body && body.ok) return { status: 'done', message: '' };
		if (body && body.error === 'Wrong password') return { status: 'wrongPassword', message: body.error };
		if (body && body.error) return { status: 'failed', message: body.error };
	} catch (e) {
		if (e.status >= 400 && e.status < 500) return { status: 'failed', message: `Rejected by the server (HTTP ${e.status})` };
	}
	return { status: 'unknown', message: 'No answer from the server. Check the catalog before adding this album again' };
};
