import glamorous from "glamorous";
import { colors, motion, radius, shadow, type, z, breakpoints } from "../../styles/tokens";

// Shared building blocks for the right-hand slide-in drawers (album form, CSV import).

export const Backdrop = glamorous.div(
	{
		position: 'fixed',
		top: 0, right: 0, bottom: 0, left: 0,
		background: colors.overlay,
		zIndex: z.overlay,
		opacity: 0,
		transition: `opacity ${motion.med}`
	},
	({ open }) => open ? { opacity: 1 } : { pointerEvents: 'none' }
);

export const Panel = glamorous.aside(
	{
		position: 'fixed',
		top: 0,
		right: 0,
		bottom: 0,
		width: 'min(540px, 100vw)',
		background: colors.surface,
		borderLeft: `1px solid ${colors.border}`,
		boxShadow: shadow.lg,
		zIndex: z.drawer,
		display: 'flex',
		flexDirection: 'column',
		transform: 'translateX(100%)',
		transition: `transform ${motion.med}`,
		[breakpoints.phone]: { width: '100vw', borderLeft: 0 }
	},
	// When closed, the panel is fully translated offscreen — disable pointer events so it
	// can't intercept clicks at the right edge of the viewport during transition.
	({ open }) => open ? { transform: 'translateX(0)' } : { pointerEvents: 'none' }
);

export const Header = glamorous.div({
	display: 'flex',
	alignItems: 'center',
	gap: 8,
	padding: '14px 16px',
	borderBottom: `1px solid ${colors.borderSoft}`,
	background: colors.surfaceAlt
});

export const HeaderTitle = glamorous.div({
	...type.heading,
	flex: '1 1 auto',
	color: colors.ink
});

export const HeaderSub = glamorous.div({
	...type.bodySm,
	color: colors.inkMuted,
	marginTop: 2
});

export const Body = glamorous.div({
	flex: '1 1 auto',
	overflowY: 'auto',
	padding: '20px 22px 28px',
	display: 'flex',
	flexDirection: 'column',
	gap: 24
});

export const Section = glamorous.section({
	display: 'flex',
	flexDirection: 'column',
	gap: 12
});

export const SectionTitle = glamorous.div({
	...type.overline,
	color: colors.inkMuted,
	paddingBottom: 6,
	borderBottom: `1px solid ${colors.borderSoft}`,
	marginBottom: 4
});

export const Footer = glamorous.div({
	position: 'sticky',
	bottom: 0,
	display: 'flex',
	alignItems: 'center',
	justifyContent: 'space-between',
	gap: 8,
	padding: '14px 16px',
	borderTop: `1px solid ${colors.borderSoft}`,
	background: colors.surface,
	boxShadow: '0 -8px 16px rgba(40, 30, 15, 0.04)'
});

export const FooterRight = glamorous.div({ display: 'inline-flex', gap: 8 });

export const HiddenFile = glamorous.input({
	position: 'absolute',
	opacity: 0,
	width: 0,
	height: 0,
	pointerEvents: 'none'
});

export const Banner = glamorous.div(
	{
		...type.bodySm,
		padding: '8px 12px',
		borderRadius: radius.md,
		background: colors.dangerSoft,
		color: colors.dangerHover,
		border: `1px solid ${colors.danger}`
	},
	({ tone }) => tone === 'info' ? {
		background: colors.accentSoft,
		color: colors.accentHover,
		borderColor: colors.accent
	} : null
);
