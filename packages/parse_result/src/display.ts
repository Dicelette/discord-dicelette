import { TEMPLATE_PLACEHOLDER } from "@dicelette/core";
import type { RollDisplay } from "@dicelette/types";

/** Line template of the presenter for a server's display settings; undefined keeps the default. */
export function rollFormat(display?: RollDisplay): string | undefined {
	if (display?.template?.trim()) return display.template;
	if (!display?.hideNotation && !display?.hideDetails) return undefined;
	const parts = [
		display.hideNotation ? undefined : "{{notation}}",
		display.hideDetails ? undefined : "{{details}}",
	]
		.filter(Boolean)
		.join(" ⟶ ");
	return `{{verdict}} — ${parts ? `${parts} = ` : ""}{{total}}`;
}

/** Header template for a server's display settings; undefined keeps the default header. */
export function headerFormat(display?: RollDisplay): string | undefined {
	if (display?.headerTemplate?.trim()) return display.headerTemplate;
	if (!display?.player && !display?.commentPosition) return undefined;
	return display.commentPosition === "inline"
		? "{{name}} {{compare}} • {{time}} — {{comment}}\n{{stat}}"
		: "{{name}} {{compare}} • {{time}}\n{{stat}} {{comment}}";
}

const DANGLING = /^[\s—–•|:,]+|[\s—–•|:,-]+$/g;

/** Renders a header template line by line: separators left dangling by empty values and empty lines are dropped. */
export function renderHeader(
	template: string,
	values: Record<string, string | undefined>
) {
	return template
		.replaceAll("\\n", "\n")
		.split("\n")
		.map((line) =>
			line
				.split(TEMPLATE_PLACEHOLDER)
				.map((token, i) => (i % 2 ? (values[token.replace(/[{}\s]/g, "")] ?? "") : token))
				.join("")
				.replace(/\(\s*\)/g, "")
				.replace(/\s[—–•|:,](?=\s+[—–•|:,](?:\s|$))/g, "")
				.replace(/ {2,}/g, " ")
				.replace(DANGLING, "")
		)
		.filter((line) => !/^(?:-#|#{1,3}|>{1,3})?\s*$/.test(line))
		.join("\n");
}
