import { SortOrder } from "@dicelette/core";
import type { PlaygroundOptions } from "./types";

// Stand-in ids for fake Discord entities used in the preview output.
export const FAKE_AUTHOR_ID = "0".repeat(18);
export const FAKE_SAVE_CHANNEL = "2".repeat(18);
export const FAKE_GUILD = "1".repeat(18);
export const FAKE_MESSAGEID = "3".repeat(18);

export const DASHBOARD_URL = import.meta.env.DEV
	? "/"
	: "https://dashboard.dicelette.app";

/** Logs in on the dashboard host (where the OAuth callback lives), then comes back here. */
export const LOGIN_URL = `${import.meta.env.DEV ? "" : DASHBOARD_URL}/api/auth/discord?redirect=playground`;

export const DEFAULT_OPTIONS: PlaygroundOptions = {
	expression: "1d20+5>=15",
	pseudo: "",
	criticalSuccess: "",
	criticalFailure: "",
	charName: "",
	statName: "",
	customFormula: "",
	timestamp: false,
	disableCompare: false,
	sortOrder: SortOrder.None,
	sortPool: undefined,
	showContext: false,
	showSaveLink: false,
	statistics: {},
	customCriticals: [],
	rollDisplay: {},
	open: {
		general: false,
		character: false,
		criticals: false,
	},
	panelOpen: true,
};

export const QUICK_DICE = [4, 6, 8, 10, 12, 20, 100] as const;

export const EXAMPLES: { key: string; expression: string }[] = [
	{ key: "simple", expression: "2d6+3" },
	{ key: "compare", expression: "1d20+5>=15" },
	{ key: "opposition", expression: "1d20>=10>20" },
	{ key: "criticals", expression: "1d20{cs:>=19}{cf:<=2}>=12" },
	{ key: "comment", expression: "1d20+4 # Initiative" },
	{ key: "keep", expression: "4d6kh3" },
	{ key: "bulk", expression: "3#1d20" },
	{ key: "shared", expression: "1d100+10;&+15" },
];

export const HISTORY_LIMIT = 30;
