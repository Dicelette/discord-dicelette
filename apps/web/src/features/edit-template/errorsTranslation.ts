import { lDiceError, ln } from "@dicelette/localization";
import { type Locale, toDiscordLocale } from "@shared";

/** Translated dice/template error, or the error's own message. */
export function errorMessage(error: unknown, locale: Locale): string | undefined {
	if (error instanceof Error)
		return lDiceError(error, ln(toDiscordLocale(locale))) ?? error.message;
	if (typeof error === "string") return error;
	return undefined;
}

export function errorCode(error: unknown, t: (key: string) => string, locale: Locale) {
	return errorMessage(error, locale) ?? t("template.errors.validation");
}
