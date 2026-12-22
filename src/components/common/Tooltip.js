import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import ReactDOM from "react-dom";
import glamorous from "glamorous";
import { colors, radius, shadow, type, z } from "../../styles/tokens";

// A tooltip for a trigger inside a scrolling table: the bubble is rendered into
// document.body with position: fixed, so overflow on the table can't clip it.
// A mouse opens it on hover; touch, pen and keyboard toggle it with a tap/click.
// Clicks and Enter on the trigger don't reach the row underneath.

const GAP = 6;
const MARGIN = 8;

const Bubble = glamorous.div({
	...type.bodySm,
	position: 'fixed',
	zIndex: z.popover,
	maxWidth: 320,
	padding: '8px 10px',
	background: colors.ink,
	color: colors.paper,
	borderRadius: radius.md,
	boxShadow: shadow.md,
	whiteSpace: 'normal',
	overflowWrap: 'anywhere',
	pointerEvents: 'none'
});

// A plain span, not glamorous: glamorous 4 drops props it doesn't know as HTML
// attributes, and its list has no pointer events.
const anchorStyle = { display: 'inline-block' };

let nextId = 0;

const Tooltip = ({ text, children }) => {
	const [open, setOpen] = useState(false);
	const [pos, setPos] = useState(null);
	const anchorRef = useRef(null);
	const bubbleRef = useRef(null);
	const pointerType = useRef(null);
	const idRef = useRef(null);
	if (idRef.current === null) idRef.current = `tooltip-${++nextId}`;

	// Place below the trigger (above if there's no room), kept inside the viewport.
	useLayoutEffect(() => {
		if (!open) { setPos(null); return; }
		const t = anchorRef.current.getBoundingClientRect();
		const b = bubbleRef.current.getBoundingClientRect();
		let top = t.bottom + GAP;
		if (top + b.height > window.innerHeight - MARGIN && t.top - GAP - b.height >= MARGIN) {
			top = t.top - GAP - b.height;
		}
		const left = Math.max(MARGIN, Math.min(t.left, window.innerWidth - MARGIN - b.width));
		setPos({ top, left });
	}, [open, text]);

	useEffect(() => {
		if (!open) return;
		const close = () => setOpen(false);
		const onPointerDown = e => {
			if (anchorRef.current && !anchorRef.current.contains(e.target)) close();
		};
		const onKey = e => { if (e.key === 'Escape') close(); };
		window.addEventListener('scroll', close, true);
		window.addEventListener('resize', close);
		document.addEventListener('pointerdown', onPointerDown);
		document.addEventListener('keydown', onKey);
		return () => {
			window.removeEventListener('scroll', close, true);
			window.removeEventListener('resize', close);
			document.removeEventListener('pointerdown', onPointerDown);
			document.removeEventListener('keydown', onKey);
		};
	}, [open]);

	const handlers = {
		onPointerDown: e => { pointerType.current = e.pointerType; },
		// Over/out, ignoring moves between the span and its child, rather than enter/leave.
		onPointerOver: e => { if (e.pointerType === 'mouse') setOpen(true); },
		onPointerOut: e => {
			if (e.pointerType !== 'mouse') return;
			if (anchorRef.current && anchorRef.current.contains(e.relatedTarget)) return;
			setOpen(false);
		},
		onClick: e => {
			e.stopPropagation();
			// A mouse already opened it on hover; any other click toggles.
			if (pointerType.current !== 'mouse') setOpen(o => !o);
			pointerType.current = null;
		},
		onKeyDown: e => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); },
		onBlur: () => { if (pointerType.current !== 'mouse') setOpen(false); }
	};

	return (
		<span ref={anchorRef} style={anchorStyle} {...handlers}>
			{React.cloneElement(React.Children.only(children), { 'aria-describedby': open ? idRef.current : undefined })}
			{open && ReactDOM.createPortal(
				<Bubble
					innerRef={bubbleRef}
					id={idRef.current}
					role="tooltip"
					style={pos ? { top: pos.top, left: pos.left } : { top: 0, left: 0, visibility: 'hidden' }}
				>
					{text}
				</Bubble>,
				document.body
			)}
		</span>
	);
};

export default Tooltip;
