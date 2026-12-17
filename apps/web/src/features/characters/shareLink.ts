const DEFAULT_CHAR_SLUG = "default";

const charSlug = (charName: string | null) =>
	encodeURIComponent(charName ?? DEFAULT_CHAR_SLUG);

/** Builds the shareable single-character URL, using "default" for unnamed characters. */
export function buildCharShareHref(
	guildId: string,
	userId: string,
	charName: string | null
): string {
	return `/char/${guildId}/${userId}/${charSlug(charName)}`;
}

/** The user's own sheet, opened from the account data tab. */
export function accountCharHref(guildId: string, charName: string | null): string {
	return `/account/char/${guildId}/${charSlug(charName)}`;
}

/** Whether a character matches a URL slug produced by `buildCharShareHref`. */
export function matchesCharSlug(charName: string | null, slug: string): boolean {
	const decoded = decodeURIComponent(slug);
	return decoded === DEFAULT_CHAR_SLUG ? charName === null : charName === decoded;
}
