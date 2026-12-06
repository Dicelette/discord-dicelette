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
