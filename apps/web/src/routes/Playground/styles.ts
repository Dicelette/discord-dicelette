export const pageSx = {
	maxWidth: 1240,
	mx: "auto",
	width: "100%",
	px: { xs: 2, sm: 3 },
	pb: 6,
} as const;
export const topBarSx = {
	display: "flex",
	alignItems: "center",
	justifyContent: "space-between",
	gap: 2,
	flexWrap: "wrap",
	py: 2,
} as const;
export const toolbarBoxSx = {
	display: "flex",
	alignItems: "center",
	gap: 1,
	flexWrap: "wrap",
} as const;
export const paperSx = { p: { xs: 2, sm: 3 } } as const;
export const panelHeaderSx = {
	display: "flex",
	alignItems: "center",
	justifyContent: "space-between",
	gap: 1,
	mb: 1.5,
} as const;
export const summaryTitleSx = { fontWeight: 600 } as const;
export const accordionSx = {
	borderTop: 1,
	borderColor: "divider",
	bgcolor: "transparent",
	"&::before": { display: "none" },
} as const;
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
