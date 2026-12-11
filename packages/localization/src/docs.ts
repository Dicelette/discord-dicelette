import { readFileSync } from "node:fs";
import i18next from "i18next";
import "@dicelette/localization";

type DocTree = { [key: string]: string | DocTree };

const DOCS = {
	help: {
		admin: { messageDB: "message_db", messageNoDB: "message_no_db" },
		bug: { message: "bug_report" },
		diceNotation: "dice_notation",
		fr: { message: "feature_request" },
		general: { message: "general" },
		message: "message",
		messageDB: "cmd_db",
		register: { message: "register" },
	},
} as const satisfies DocTree;

type DocStrings<T> = { [K in keyof T]: T[K] extends string ? string : DocStrings<T[K]> };
export type DocsResources = DocStrings<typeof DOCS>;

function readDocs(lng: string, tree: DocTree): DocTree {
	return Object.fromEntries(
		Object.entries(tree).map(([key, file]) => [
			key,
			typeof file === "string"
				? readFileSync(new URL(`../docs/${lng}/${file}.md`, import.meta.url), "utf-8")
				: readDocs(lng, file),
		])
	);
}

function loadDocs() {
	for (const lng of Object.keys(i18next.store.data))
		i18next.addResourceBundle(lng, "translation", readDocs(lng, DOCS), true);
}

// The import order can run this before the localization init has finished.
if (i18next.isInitialized) loadDocs();
else i18next.on("initialized", loadDocs);
