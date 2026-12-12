export const pageSx = {
	maxWidth: 1240,
	mx: "auto",
	width: "100%",
	minWidth: 0,
	px: { xs: 2, sm: 3 },
	pb: 6,
} as const;
export const paperSx = { p: 3 } as const;
export const summaryTitleSx = { fontWeight: 600 } as const;
export const summarySx = { bgcolor: "action.hover" } as const;
export const monoSx = { fontFamily: "var(--code-font-family)" } as const;
export const boxBaseSx = {
	p: 2,
	borderRadius: 1,
	bgcolor: "var(--bg-default)",
	border: 1,
	borderColor: "divider",
	minHeight: 96,
} as const;
export const codeBoxSx = {
	...boxBaseSx,
	...monoSx,
	m: 0,
	fontSize: 13,
	overflow: "auto",
	whiteSpace: "pre-wrap",
	wordBreak: "break-word",
} as const;
export const statCellSx = {
	bgcolor: "background.paper",
	py: 1.5,
	px: 2,
	display: "flex",
	flexDirection: "column",
	alignItems: "center",
	gap: 0.5,
} as const;
export const navListSx = { overflow: "hidden" } as const;
export const navRowSx = {
	width: "100%",
	minHeight: 48,
	px: 2,
	"&:not(:last-of-type)": { borderBottom: 1, borderColor: "divider" },
	justifyContent: "flex-start",
	textAlign: "left",
} as const;
export const subPageSx = { p: 2.5 } as const;
export const subPageHeaderSx = {
	display: "flex",
	alignItems: "center",
	justifyContent: "space-between",
	gap: 1,
	mt: 1,
} as const;
export const slideSx = (direction: "forward" | "back" | null) =>
	direction &&
	({
		"@keyframes playgroundSlide": {
			from: {
				opacity: 0,
				transform: `translateX(${direction === "forward" ? 24 : -24}px)`,
			},
			to: { opacity: 1, transform: "none" },
		},
		animation: "playgroundSlide 180ms ease-out",
		"@media (prefers-reduced-motion: reduce)": { animation: "none" },
	} as const);
export const PANEL_WIDTH = 380;
export const sidePanelSx = {
	display: "flex",
	flexDirection: "column",
	height: "100%",
} as const;
export const sidePanelHeaderSx = {
	display: "flex",
	alignItems: "center",
	gap: 1,
	px: 2,
	py: 1.5,
	borderBottom: 1,
	borderColor: "divider",
} as const;
export const sidePanelAsideSx = {
	width: PANEL_WIDTH,
	flexShrink: 0,
	position: "sticky",
	top: 0,
	height: "100vh",
	borderLeft: 1,
	borderColor: "divider",
	bgcolor: "background.paper",
} as const;
