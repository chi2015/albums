import React, { useState, useEffect, useRef } from "react";
import glamorous from "glamorous";
import { colors, radius, type } from "../../styles/tokens";
import { monthShort } from "../../utils/months";
import { CSV_COLUMNS, parseAlbumsCsv } from "../../utils/albumsCsv";
import { importAlbum } from "../../utils/importAlbum";
import Button from "../common/Button";
import IconButton from "../common/IconButton";
import TextField from "../common/TextField";
import { CloseIcon, UploadIcon } from "../common/Icon";
import {
	Backdrop, Panel, Header, HeaderTitle, HeaderSub, Body, Section, SectionTitle,
	Footer, FooterRight, HiddenFile, Banner
} from "../common/Drawer";

const Hint = glamorous.div({ ...type.bodySm, color: colors.inkMuted });
const Columns = glamorous.code({ ...type.mono, color: colors.inkSoft });

const FileRow = glamorous.div({ display: 'flex', alignItems: 'center', gap: 12 });
const FileName = glamorous.div({ ...type.bodySm, color: colors.inkSoft, minWidth: 0, overflowWrap: 'anywhere' });

const List = glamorous.ul({
	listStyle: 'none',
	margin: 0,
	padding: 0,
	border: `1px solid ${colors.borderSoft}`,
	borderRadius: radius.md
});

const Item = glamorous.li({
	...type.bodySm,
	display: 'flex',
	gap: 10,
	padding: '8px 12px',
	borderBottom: `1px solid ${colors.borderSoft}`,
	':last-child': { borderBottom: 0 }
});

const Line = glamorous.span({ ...type.mono, color: colors.inkSubtle, minWidth: 28 });
const ItemMain = glamorous.div({ flex: '1 1 auto', minWidth: 0, overflowWrap: 'anywhere' });
const ItemMeta = glamorous.div({ color: colors.inkMuted });
const ItemStatus = glamorous.span({ flexShrink: 0 });

const CheckLabel = glamorous.label({
	...type.bodySm,
	display: 'flex',
	alignItems: 'center',
	gap: 8,
	color: colors.inkSoft,
	cursor: 'pointer'
});

const STATUS = {
	ready: { label: 'Ready', color: colors.inkMuted },
	importing: { label: 'Adding…', color: colors.accent },
	done: { label: 'Added', color: colors.success },
	failed: { label: 'Not added', color: colors.danger },
	unknown: { label: 'Unconfirmed', color: colors.danger },
	invalid: { label: 'Skipped', color: colors.danger }
};

const plural = (n) => `${n} album${n === 1 ? '' : 's'}`;
const isPending = (row) => row.status === 'ready' || row.status === 'failed';

const readCsv = async (file) => {
	const buffer = await new Response(file).arrayBuffer();
	try {
		return parseAlbumsCsv(new TextDecoder('utf-8', { fatal: true }).decode(buffer));
	} catch (e) {
		return { rows: [], error: 'The file is not in UTF-8. Save it again as "CSV UTF-8".' };
	}
};

// The narrowest catalog filter that shows every imported album, or null if they span years.
const commonDate = (albums) => {
	const [first, ...rest] = albums;
	if (rest.some(a => a.year !== first.year)) return null;
	return { year: first.year, month: rest.some(a => a.month !== first.month) ? '00' : first.month };
};

const ImportDrawer = ({ open, onClose, onImported }) => {
	const [fileName, setFileName] = useState('');
	const [rows, setRows] = useState([]);
	const [fileError, setFileError] = useState('');
	const [pass, setPass] = useState('');
	const [passError, setPassError] = useState('');
	const [allowMissingCover, setAllowMissingCover] = useState(false);
	const [running, setRunning] = useState(false);
	const [stopping, setStopping] = useState(false);

	const fileInputRef = useRef(null);
	const stopRef = useRef(false);

	useEffect(() => {
		if (!open) return;
		setFileName('');
		setRows([]);
		setFileError('');
		setPass('');
		setPassError('');
		setAllowMissingCover(false);
	}, [open]);

	useEffect(() => {
		if (!open || running) return;
		const onKey = (e) => { if (e.key === 'Escape') onClose(); };
		document.addEventListener('keydown', onKey);
		return () => document.removeEventListener('keydown', onKey);
	}, [open, running, onClose]);

	const close = () => { if (!running) onClose(); };

	const pickFile = async (e) => {
		const file = e.target.files && e.target.files[0];
		e.target.value = ''; // Let the same file be picked again after it has been corrected.
		if (!file) return;
		const parsed = await readCsv(file);
		setFileName(file.name);
		setFileError(parsed.error);
		setRows(parsed.rows.map(r => ({ ...r, status: r.error ? 'invalid' : 'ready', message: r.error })));
	};

	const updateRow = (line, patch) =>
		setRows(prev => prev.map(r => r.line === line ? { ...r, ...patch } : r));

	const start = async () => {
		if (!pass) {
			setPassError('Edit password is required');
			return;
		}
		setPassError('');
		setRunning(true);
		stopRef.current = false;

		// Includes albums added by an earlier attempt, so that a retry keeps them in view.
		const added = rows.filter(r => r.status === 'done').map(r => r.album);
		const addedBefore = added.length;
		// One at a time: each request opens its own database and FTP connection on the server.
		for (const row of rows.filter(isPending)) {
			if (stopRef.current) break;
			updateRow(row.line, { status: 'importing', message: '' });
			const result = await importAlbum(row.album, { pass, allowMissingCover });
			if (result.status === 'wrongPassword') {
				updateRow(row.line, { status: 'ready', message: '' });
				setPassError(result.message);
				break;
			}
			updateRow(row.line, result);
			if (result.status === 'done') added.push(row.album);
		}

		setRunning(false);
		setStopping(false);
		if (added.length > addedBefore) onImported(commonDate(added));
	};

	const stop = () => {
		stopRef.current = true;
		setStopping(true);
	};

	const count = (status) => rows.filter(r => r.status === status).length;
	const pending = rows.filter(isPending).length;
	const done = count('done');
	const summary = [
		done && `${plural(done)} added`,
		count('ready') && `${count('ready')} ready`,
		count('failed') && `${count('failed')} not added`,
		count('unknown') && `${count('unknown')} unconfirmed`,
		count('invalid') && `${count('invalid')} skipped because of errors in the file`
	].filter(Boolean).join(', ');

	return (
		<>
			<Backdrop open={open} onClick={close} />
			<Panel open={open} aria-hidden={!open} role="dialog" aria-modal="true" aria-label="Import albums">
				<Header>
					<div style={{ flex: '1 1 auto', minWidth: 0 }}>
						<HeaderTitle>Import albums</HeaderTitle>
						<HeaderSub>Add several albums at once from a CSV file.</HeaderSub>
					</div>
					<IconButton icon={<CloseIcon size={18} />} label="Close" onClick={close} disabled={running} />
				</Header>

				<Body>
					{fileError && <Banner role="alert">{fileError}</Banner>}

					<Section>
						<SectionTitle>CSV file</SectionTitle>
						<Hint>Columns, in this order: <Columns>{CSV_COLUMNS.join(', ')}</Columns></Hint>
						<Hint>A header row is optional. Cover link and copyright can be empty.</Hint>
						<FileRow>
							<Button
								kind="secondary"
								leadingIcon={<UploadIcon size={16} />}
								onClick={() => fileInputRef.current.click()}
								disabled={running}
								type="button"
							>
								{fileName ? 'Choose another file' : 'Choose file'}
							</Button>
							<FileName>{fileName}</FileName>
							<HiddenFile
								innerRef={fileInputRef}
								type="file"
								accept=".csv,text/csv"
								onChange={pickFile}
								tabIndex={-1}
								aria-label="CSV file"
							/>
						</FileRow>
					</Section>

					{rows.length > 0 && (
						<>
							<Section>
								<SectionTitle>Options</SectionTitle>
								<CheckLabel>
									<input
										type="checkbox"
										checked={allowMissingCover}
										onChange={e => setAllowMissingCover(e.target.checked)}
										disabled={running}
									/>
									Add the album without a cover if its cover can't be downloaded
								</CheckLabel>
								<TextField
									name="import_pass"
									label="Edit password"
									type="password"
									value={pass}
									onChange={e => { setPass(e.target.value); setPassError(''); }}
									error={passError}
									disabled={running}
									autoComplete="current-password"
								/>
							</Section>

							<Section>
								<SectionTitle>Albums</SectionTitle>
								<Hint role="status">{summary}</Hint>
								<List>
									{rows.map(({ line, album, status, message }) => (
										<Item key={line}>
											<Line title={`Line ${line} of the file`}>{line}</Line>
											<ItemMain>
												<div>{album.artist || '?'} — {album.title || '?'}</div>
												<ItemMeta>
													{monthShort(album.month) || album.month || '?'} {album.year || '?'}
													{!album.coverUrl && ', no cover link'}
												</ItemMeta>
												{message && (
													<div style={{ color: status === 'done' ? colors.inkMuted : colors.danger }}>{message}</div>
												)}
											</ItemMain>
											<ItemStatus style={{ color: STATUS[status].color }}>{STATUS[status].label}</ItemStatus>
										</Item>
									))}
								</List>
							</Section>
						</>
					)}
				</Body>

				<Footer>
					<div />
					<FooterRight>
						{running
							? <Button kind="ghost" onClick={stop} disabled={stopping} type="button">{stopping ? 'Stopping…' : 'Stop'}</Button>
							: <Button kind="ghost" onClick={close} type="button">{done ? 'Close' : 'Cancel'}</Button>}
						<Button kind="primary" onClick={start} disabled={running || !pending} type="button">
							{running ? 'Importing…' : (pending ? `Import ${plural(pending)}` : 'Import')}
						</Button>
					</FooterRight>
				</Footer>
			</Panel>
		</>
	);
};

export default ImportDrawer;
