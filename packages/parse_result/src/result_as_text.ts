import {
	type ComparedValue,
	type CustomCritical,
	DiceTypeError,
	DiscordPresenter,
	type DiscordPresenterOptions,
	evaluate,
	formatCompared,
	isNumber,
	matchComparison,
	naturalDice,
	type Resultat,
	rolledTotal,
	SHARED_VARIABLE,
	type SharedSegment,
	type ShownComparison,
} from "@dicelette/core";
import {
	AND,
	type CustomCriticalRoll,
	IGNORE_COUNT_KEY,
	type Opposition,
	type Translation,
	type VerdictLabel,
} from "@dicelette/types";
import {
	fillTemplate,
	HEADER_KEYS,
	headerFormat,
	leadingHeader,
	messageTemplate,
	rawValues,
	renderHeader,
	rollFormat,
	splitTemplate,
	splitTotal,
	withBlockPrefix,
} from "./display";
import type { Server } from "./interfaces";
import { asciiSign, createUrl, timestamp } from "./utils";
import "uniformize";
import { ln } from "@dicelette/localization";
import { PARSE_RESULT_PATTERNS } from "@dicelette/utils";

function isResolvedComparator(rollValue?: string, originalDice?: string): boolean {
	if (originalDice || rollValue === undefined) return true;
	if (isNumber(rollValue)) return true;
	try {
		return typeof evaluate(rollValue) === "number";
	} catch {
		return false;
	}
}

/** Stands for `{{` in roll values until the header placeholders are filled. */
const ESCAPED_BRACES = "\uE000";
const VERDICT_KEYS = {
	success: "roll.success",
	failure: "roll.failure",
	criticalSuccess: "roll.critical.success",
	criticalFailure: "roll.critical.failure",
} as const satisfies Record<VerdictLabel, string>;

/** True for the main roll and segments rolling their own dice, false for formulas (`&+5`). */
function isOwnRoll({ symbol, roll }: SharedSegment) {
	if (symbol === "※") return true;
	return (
		!!roll && !roll.notation.includes(SHARED_VARIABLE) && naturalDice(roll).length > 0
	);
}

export class ResultAsText {
	parser?: string;
	error?: boolean;
	output: string;
	private readonly data: Server;
	readonly ul: Translation;
	private readonly charName?: string;
	private readonly infoRoll?: { name: string; standardized: string };
	readonly resultat?: Resultat;
	private headerCompare?: ComparedValue;
	private readonly statsPerSegment?: string[];
	private readonly commentsPerSegment?: string[];
	private readonly hiddenSegments: number;

	private ignoreCount = "";
	private lines: string[] = [];
	private commentMark = "";
	/** Stats found in a message roll (`[__Vitalité × Combat__]`), shown as `{{stat}}` by a template. */
	private statInfo?: string;
	/** Adds the author to a template header without them: comment edits and critical counts need it, on servers only. */
	requireAuthor = true;

	get rollDisplay() {
		return this.data.config?.rollDisplay;
	}

	constructor(
		result: Resultat | undefined,
		data: Server,
		critical?: { failure?: number; success?: number; onResult?: boolean },
		charName?: string,
		infoRoll?: { name: string; standardized: string },
		customCritical?: Record<string, CustomCritical>,
		opposition?: Opposition,
		statsPerSegment?: string[]
	) {
		this.data = data;
		this.infoRoll = infoRoll;
		this.ul = ln(data.lang);
		this.resultat = result && { ...result };
		this.ignoreCount = this.setIgnoreCount();
		this.statsPerSegment = statsPerSegment?.some((s) => s?.trim().length)
			? statsPerSegment
			: undefined;
		this.commentsPerSegment = this.extractCommentsPerSegment();
		this.hiddenSegments = this.countHiddenSegments();
		this.charName = charName;
		if (!result) this.error = true;
		else this.parser = this.parse(!!infoRoll, critical, customCritical, opposition);
		this.output = this.defaultMessage();
	}

	private errorMessage() {
		const { dice } = this.data;
		if (!dice) return this.ul("error.invalidDice.notFound");
		if (dice?.startsWith("-")) return this.ul("error.invalidDice.minus", { dice });

		return this.ul("error.invalidDice.withDice", { dice });
	}

	defaultMessage() {
		if (this.error) return this.errorMessage();
		return this.message();
	}

	private message(time?: boolean) {
		return (
			this.custom(this.data.userId, time) ??
			`${this.infoRollTotal(true, time)}${this.parser}`
		);
	}

	/** Message laid out by the server's display settings; undefined keeps the default layout. */
	private custom(authorId?: string, time?: boolean) {
		if (!this.resultat) return undefined;
		const template = messageTemplate(this.data.config?.rollDisplay);
		if (template) {
			const { before, block, after } = splitTemplate(template);
			// The header values show once, on the first result of a repeated block.
			const noHeader = Object.fromEntries(HEADER_KEYS.map((key) => [key, ""]));
			const lines = block
				? this.lines.map((line, i) =>
						withBlockPrefix(
							block,
							symbolAfterHeader(i ? fillTemplate(line, noHeader) : line)
						)
					)
				: [];
			const body = [before, lines.join("\n"), after];
			return this.header(body.join("\n"), authorId, time, true).replaceAll(
				ESCAPED_BRACES,
				"{{"
			);
		}
		const format = headerFormat(this.data.config?.rollDisplay);
		if (!format) return undefined;
		return `${this.header(format, authorId, time)}\n ${this.lines.join("\n ")}`;
	}

	private header(format: string, authorId?: string, time?: boolean, raw?: boolean) {
		const mention = authorId ? `*<@${authorId}>*` : "";
		const name = this.charName?.capitalize() ?? "";
		const bold = name ? `**__${name}__**` : "";
		const stat = this.globalInfoRoll();
		const values = (character: string, shown: string) => ({
			character: raw
				? character.replaceAll("**__", "").replaceAll("__**", "")
				: character,
			player: raw ? mention.replaceAll("*", "") : mention,
			name: this.headerName(shown, mention),
			compare: raw
				? this.rawCompare()
				: `${this.compareHint()} ${this.ignoreCount}`.trim(),
			time: time ? timestamp(this.data.config?.timestamp).replace(/^\s*•\s*/, "") : "",
			stat: raw
				? stat
					? this.infoRoll?.name.capitalize()
					: this.statInfo?.replace(/^\[__|__\]$/g, "")
				: stat,
			comment: raw
				? this.commentMark
						.replace(this.statInfo ?? "", "")
						.replace(/^\s*_ _\s*$/, "")
						.trim()
						.replace(/(^|\s)\*(.*)\*$/, "$1$2")
				: this.commentMark,
		});
		const header = renderHeader(format, values(bold, bold));
		if (!authorId || !this.requireAuthor || header.includes(authorId)) return header;
		const link = (text: string) => `[${text}](https://discord.com/users/${authorId})`;
		return renderHeader(
			format,
			values(
				name ? link(raw ? name : bold) : raw ? `<@${authorId}>` : mention,
				bold ? link(bold) : mention
			)
		);
	}

	private rawCompare() {
		return `${this.compareHint().replace(/[`()]/g, "")} ${this.ignoreCount}`.trim();
	}

	private headerName(character: string, player: string) {
		const display = this.data.config?.rollDisplay;
		const shown = messageTemplate(display) ? "both" : (display?.player ?? "both");
		if (!character || shown === "mention") return player;
		if (shown === "character" || !player) return character;
		return `${character} (${player})`;
	}

	private infoRollTotal(mention?: boolean, time?: boolean) {
		let mentionUser = `<@${this.data.userId}>`;
		const titleCharName = `__**${this.charName?.capitalize()}**__`;
		mentionUser = this.charName ? `${titleCharName} (${mentionUser})` : mentionUser;
		let user = " ";
		if (mention) user = mentionUser;
		else if (this.charName) user = titleCharName;
		if (time) user += `${timestamp(this.data?.config?.timestamp)}`;
		if (user.trim().length > 0)
			user += `${this.ul("common.space")}${this.compareHint()}:\n`;
		const info = this.globalInfoRoll();
		return info ? `${user}${info}\n` : user;
	}
	/** Stat line of the whole roll; shared rolls show one per segment instead. */
	private globalInfoRoll() {
		if (!this.infoRoll || this.statsPerSegment?.length) return undefined;
		return `[__${this.infoRoll.name.capitalize()}__]`;
	}

	/** Bold verdict word, from the server's labels or the translation. */
	private verdict(key: VerdictLabel) {
		const label = this.data.config?.rollDisplay?.labels?.[key]?.trim();
		return `**${label || this.ul(VERDICT_KEYS[key])}**`;
	}

	private get format(): DiscordPresenterOptions["format"] {
		const template = messageTemplate(this.data.config?.rollDisplay);
		if (!template) return rollFormat(this.data.config?.rollDisplay);
		const { block = "" } = splitTemplate(template);
		return (values) => {
			const [total, chained] = splitTotal(values.total);
			// Header placeholders are filled afterwards: a value must not be read as one.
			const escaped = Object.fromEntries(
				Object.entries(rawValues({ ...values, total })).map(([key, value]) => [
					key,
					value?.replaceAll("{{", ESCAPED_BRACES),
				])
			);
			return fillTemplate(block, escaped, {
				total: chained.replaceAll("{{", ESCAPED_BRACES),
			});
		};
	}

	private compareHint() {
		if (this.data.config?.rollDisplay?.hideHeaderCompare) return "";
		const header = this.headerCompare ?? this.resultat?.compare;
		const isSharedRoll = PARSE_RESULT_PATTERNS.allSharedSymbols.test(
			this.resultat?.result || ""
		);
		if (!header || isSharedRoll) return "";
		return ` (\`${asciiSign(header.sign)} ${formatCompared(header)}\`)`;
	}

	logUrl(url?: string) {
		return {
			result: `${this.message(true)}${this.createUrl(undefined, url)}`,
		};
	}
	context(context: { guildId: string; channelId: string; messageId: string }) {
		return {
			result: `${this.message(true)}${this.createUrl(context)}`,
		};
	}

	createUrl(
		context?: { guildId: string; channelId: string; messageId: string },
		logUrl?: string
	) {
		return createUrl(this.ul, context, logUrl);
	}
	/** Structured roll of a `;` segment, when core returned one per segment. */
	private segmentRoll(index: number) {
		const { segments, rolls, result = "" } = this.resultat ?? {};
		if (segments) return segments[index]?.roll;
		return rolls?.length === result.split(";").length ? rolls[index] : undefined;
	}

	/** Roll line from its tree; shared segments keep their symbol and comment. */
	private presented(index: number, options: DiscordPresenterOptions = {}) {
		const segment = this.resultat?.segments?.[index];
		const line = this.segmentRoll(index)?.present(
			new DiscordPresenter({
				format: this.format,
				labels: this.resultat?.labels,
				explodingSuccess: (segment ?? this.resultat)?.explodingSuccess,
				countedCompare: this.resultat?.countedCompare,
				flagSymbols: this.rollDisplay?.flagSymbols,
				...options,
			})
		);
		return line && segment ? `${segment.symbol} ${segment.comment}${line}` : line;
	}

	/** Renders a shared segment from its structured roll: own rolls show `[total]`, formulas the bare total,
	 * `✓`/`✕` their verdict and comparison. */
	private sharedLine(
		index: number,
		critical?: { failure?: number; success?: number },
		customCritical?: Record<string, CustomCritical>,
		opposition?: ComparedValue
	): string | undefined {
		const segment = this.resultat?.segments?.[index];
		if (!segment?.roll) return undefined;
		if (segment.compare) {
			const { roll, compare } = segment;
			// `&` stands for the main roll, so its natural dice carry over
			const main = this.resultat?.segments?.find((s) => s.symbol === "※");
			const natural = [
				...naturalDice(roll),
				...(main?.roll ? naturalDice(main.roll) : []),
			];
			const total = rolledTotal(roll);
			const opposed = !!opposition && segment.symbol === "✓";
			const tested = opposed ? opposition : compare;
			const crit = this.critical(natural, total, critical, customCritical);
			const verdict =
				crit?.successOrFailure ??
				this.verdict(
					matchComparison(tested.sign, total, tested.value) ? "success" : "failure"
				);
			const shown = opposed
				? {
						comparisons: this.comparisons(tested, crit, compare, opposition),
						joiner: AND,
					}
				: { compare };
			const presenter = new DiscordPresenter({
				labels: this.resultat?.labels,
				...shown,
				format: this.format,
				flagSymbols: this.rollDisplay?.flagSymbols,
				verdict: () => verdict,
			});
			return `◈ ${roll.present(presenter)}`;
		}
		return this.presented(index, {
			total: (roll) => {
				const total = segment.total ?? rolledTotal(roll);
				return isOwnRoll(segment) ? `\` [${total}] \`` : `\` ${total} \``;
			},
		});
	}

	/** Rare segments core couldn't give a tree: shown as core wrote them. */
	private plainLine(r: string) {
		const verdict = /^[✓✕]/.exec(r)?.[0];
		const text = r
			.replace(/^[✓✕]\s*/, "")
			.replace(":", " ⟶")
			.replaceAll("*", "\\*");
		if (!verdict) return text;
		return `◈ ${this.verdict(verdict === "✓" ? "success" : "failure")} — ${text}`;
	}

	private parse(
		interaction?: boolean,
		critical?: { failure?: number; success?: number },
		customCritical?: Record<string, CustomCritical>,
		opposition?: Opposition
	) {
		if (!this.resultat) return "";
		this.headerCompare = undefined;
		const lines = this.resultat.result.split(";");
		const oppositions = [opposition].flat();
		const rendered = lines.map((r, index) =>
			this.withSegmentHeader(
				index,
				this.line(
					r,
					index,
					critical,
					customCritical,
					oppositions[this.segmentPosition(index)]
				)
			)
		);
		const comment = this.comment(interaction);
		const hasComment = comment.trim().length > 0 && comment !== "_ _";
		this.lines = rendered;
		this.commentMark = comment === "_ _" ? "" : comment.trim();
		const separator = hasComment ? "\n  " : "\n ";
		const joinedRes = rendered.join(separator);
		if (hasComment) return ` ${comment} ${joinedRes.trimEnd()}`;
		if (comment === "\n") return `${lines.length > 1 ? " " : "\n "}${joinedRes}`;
		return ` ${joinedRes}`;
	}

	private line(
		r: string,
		index: number,
		critical?: { failure?: number; success?: number },
		customCritical?: Record<string, CustomCritical>,
		opposition?: ComparedValue
	): string {
		const segment = this.resultat?.segments?.[index];
		const isCompared = segment
			? segment.symbol === "※" && !!segment.compare
			: !/^[✓✕◈]/.test(r);
		if (!this.resultat?.compare || !isCompared)
			return (
				this.sharedLine(index, critical, customCritical, opposition) ??
				this.presented(index) ??
				this.plainLine(r)
			);
		return this.compared(r, index, critical, customCritical, opposition);
	}

	private segmentTotal(r: string, index: number) {
		const { segments, total, result = "" } = this.resultat ?? {};
		if (segments) return segments[index]?.total ?? 0;
		if (!result.includes(";")) return total ?? 0;
		const roll = this.segmentRoll(index);
		return roll
			? rolledTotal(roll)
			: Number.parseInt(r.split(" = ").at(-1) ?? "", 10) || 0;
	}

	private compared(
		r: string,
		index: number,
		critical?: { failure?: number; success?: number },
		customCritical?: Record<string, CustomCritical>,
		opposition?: ComparedValue
	): string {
		const total = this.segmentTotal(r, index);
		const base = this.resultat!.compare!;
		this.assertResolved(base, total);
		const opposed = !!opposition && matchComparison(base.sign, total, base.value);
		const tested = opposed ? opposition : base;
		if (opposed) this.headerCompare ??= opposition;

		const crit = this.critical(
			this.naturalDice(r, index),
			total,
			critical,
			customCritical
		);
		const verdict =
			crit?.successOrFailure ??
			this.verdict(
				matchComparison(tested.sign, total, tested.value) ? "success" : "failure"
			);
		const comparisons = this.comparisons(
			tested,
			crit,
			opposed ? base : undefined,
			opposition
		);
		return (
			this.presented(index, { comparisons, joiner: AND, verdict: () => verdict }) ??
			this.plainLine(r).replace(/^(※ )?/, `$1${verdict} — `)
		);
	}

	private assertResolved(compare: ComparedValue, total: number) {
		const { rollValue, value, trivial, originalDice } = compare;
		if (value === 0 && trivial && !isResolvedComparator(rollValue, originalDice))
			throw new DiceTypeError(
				originalDice ?? this.resultat!.dice,
				"invalidDice.compare",
				{
					total,
					compare: asciiSign(compare.sign),
					rollValue,
				}
			);
	}

	/** Kept dice of segment `index`, read from the text when it has no tree. */
	private naturalDice(r: string, index: number): number[] {
		const roll = this.segmentRoll(index);
		if (roll) return naturalDice(roll);
		return [...r.matchAll(PARSE_RESULT_PATTERNS.naturalDice)].map((d) =>
			Number.parseInt(d[1], 10)
		);
	}

	private critical(
		natural: number[],
		total: number,
		critical?: { failure?: number; success?: number },
		customCritical?: Record<string, CustomCritical>
	):
		| {
				successOrFailure: string;
				isCritical: "failure" | "success" | "custom";
				custom?: CustomCritical;
		  }
		| undefined {
		if (critical) {
			const failure = critical.failure || undefined;
			const success = critical.success || undefined;
			if (failure !== undefined && natural.includes(failure))
				return {
					isCritical: "failure",
					successOrFailure: this.verdict("criticalFailure"),
				};

			if (success !== undefined && natural.includes(success))
				return {
					isCritical: "success",
					successOrFailure: this.verdict("criticalSuccess"),
				};
		}

		if (customCritical) {
			for (const [name, custom] of Object.entries(customCritical)) {
				let success: unknown;

				if (custom.onNaturalDice)
					success = natural.includes(Number.parseInt(custom.value, 10));
				else
					success = matchComparison(
						custom.sign,
						total,
						Number(evaluate(String(custom.value)))
					);

				if (success) {
					return { isCritical: "custom", successOrFailure: `**${name}**`, custom };
				}
			}
		}

		return undefined;
	}

	/** Shown comparisons: the tested one (or the custom critical's), then the opposition chain. */
	private comparisons(
		tested: ComparedValue,
		crit?: { isCritical: string; successOrFailure: string; custom?: CustomCritical },
		base?: ComparedValue,
		opposition?: ComparedValue
	): ShownComparison[] {
		const main: ShownComparison = { compare: tested };
		const chain: ShownComparison[] = [];
		const custom = crit?.isCritical === "custom" ? crit.custom : undefined;
		if (custom) {
			const customCompare = this.convertCustomCriticalToCompare(custom);
			const isBulkRoll =
				this.resultat?.dice?.includes("#d") || !!this.resultat?.result?.includes(";");
			if (!isBulkRoll) this.headerCompare = customCompare;
			if (isBulkRoll || opposition) main.compare = customCompare;
		}
		if (crit?.isCritical !== "failure") {
			if (custom && opposition)
				chain.push({ compare: opposition, label: this.ul("roll.opposition") });
			if (base) chain.push({ compare: base, label: this.ul("roll.base") });
		}
		if (opposition && chain.length)
			main.label =
				custom && crit
					? this.ul("roll.cc", {
							custom: crit.successOrFailure.toLowerCase().replaceAll("**", ""),
						})
					: this.ul("roll.opposition");
		return [main, ...chain];
	}

	private setIgnoreCount(comment: string | undefined = this.resultat?.comment) {
		if (this.ignoreCount !== "") return this.ignoreCount;
		if (
			comment?.includes(IGNORE_COUNT_KEY.key) ||
			comment?.includes(IGNORE_COUNT_KEY.emoji)
		)
			return ` ${IGNORE_COUNT_KEY.emoji} `;
		return "";
	}

	/** Counts dice in a shared roll not present in the result (hidden segments like `(1d20);&+5`). */
	private countHiddenSegments(): number {
		if (!this.resultat?.dice?.includes(";")) return 0;
		const segments = this.resultat.dice.split(";").length;
		return Math.max(0, segments - this.resultat.result.split(";").length);
	}

	private extractCommentsPerSegment(): string[] | undefined {
		if (!this.resultat?.dice?.includes(";")) return undefined;
		const segments = this.resultat.dice.split(";");
		const comments: string[] = [];

		for (const segment of segments) {
			const commentMatch = segment.match(PARSE_RESULT_PATTERNS.commentBracket);
			comments.push(commentMatch ? commentMatch[1] : "");
		}
		return comments.some((c) => c.trim().length > 0) ? comments : undefined;
	}

	private removeIgnore(comment: string | undefined): string | undefined {
		if (comment) {
			const com = comment
				.replaceAll(IGNORE_COUNT_KEY.key, "")
				.replaceAll(IGNORE_COUNT_KEY.emoji, "")
				.trim();
			if (com.trimAll() === "#") return undefined;
			return com;
		}
		return comment;
	}

	private comment(interaction?: boolean): string {
		const extractorInfo = PARSE_RESULT_PATTERNS.extractInfo.exec(
			this.resultat!.comment || ""
		);
		let info = "";

		if (extractorInfo?.[1]) {
			info = `${extractorInfo[1]} `;
			this.statInfo = extractorInfo[1].trim();
			this.resultat!.comment = this.resultat!.comment?.replace(
				PARSE_RESULT_PATTERNS.extractInfo,
				""
			).trim();
		}
		this.resultat!.comment = this.removeIgnore(this.resultat!.comment);

		const hasStatsPerSegment = this.statsPerSegment && this.statsPerSegment.length > 0;
		const sanitizedComment = this.resultat!.comment?.replaceAll(/(\\\*|\*\/|\/\*)/g, "")
			.replace(/^#\s*/u, "")
			.replaceAll("×", "*")
			.trim();
		return this.resultat!.comment
			? `${info}*${sanitizedComment}*\n `
			: interaction || hasStatsPerSegment
				? `${info ? `${info}\n` : "\n"}`
				: `${info ? `${info}\n` : ""}_ _`;
	}

	/** Position of a result line in the `;` notation: sorting reorders the segments, hidden ones are dropped. */
	private segmentPosition(index: number) {
		return this.resultat?.segments?.[index]?.index ?? index + this.hiddenSegments;
	}

	/** Prefixes a shared segment with its stat and comment (`◈ __Force__ — __dégâts__ — …`). */
	private withSegmentHeader(index: number, line: string): string {
		const position = this.segmentPosition(index);
		const statName = this.statsPerSegment?.[position];
		const commentSource = this.commentsPerSegment?.[position];
		if (!statName && !commentSource) return line;
		const comment = this.removeIgnore(commentSource);
		if (commentSource) this.ignoreCount = this.setIgnoreCount(commentSource);
		const symbol = /^[※◈]/.exec(line)?.[0] ?? (index === 0 ? "※" : "◈");
		// Labels the line may already start with (`__dégâts__ — `)
		const labeled =
			/^(?:__[^_]+__\s*—\s*)*/.exec(line.replace(/^[※◈]\s*/, ""))?.[0] ?? "";
		const rest = line.replace(/^[※◈]\s*/, "").slice(labeled.length);
		const parts = [...labeled.matchAll(/__[^_]+__/g)].map((m) => m[0]);
		if (statName && !line.includes(`__${statName}__`)) parts.push(`__${statName}__`);
		if (comment && !line.includes(`__${comment}__`)) parts.push(`__${comment}__`);
		if (!parts.length) return line;
		// In a template, the segment comes after the header values starting the line.
		const [head, body] = messageTemplate(this.data.config?.rollDisplay)
			? leadingHeader(rest)
			: ["", rest];
		const prefix = head ? `${head.trimEnd()} ` : "";
		return `${symbol} ${prefix}${parts.join(" — ")} — ${body.replace(/^\s*—\s*/, "")}`;
	}

	onMessageSend(
		context?: { guildId: string; channelId: string; messageId: string } | string,
		authorId?: string
	) {
		let linkToOriginal = "";
		if (typeof context === "object")
			linkToOriginal = this.createUrl({
				channelId: context.channelId,
				guildId: context.guildId,
				messageId: context.messageId,
			});
		else if (context) linkToOriginal = this.createUrl(undefined, context);
		const custom = this.custom(authorId, true);
		if (custom) return `${custom}${linkToOriginal}`;
		let mention = authorId ? `*<@${authorId}>*` : "";
		if (this.charName)
			mention = `**__${this.charName.capitalize()}__**${mention.length > 0 ? ` (${mention})` : ""}`;
		const headerLine = `${mention}${this.compareHint()}${this.ignoreCount}${timestamp(this.data.config?.timestamp)}`;
		const info = this.globalInfoRoll();
		const isMultiSegmentRoll = (this.resultat?.result || "").includes(";");
		const hasComment = !!this.resultat?.comment;
		const infoLine = info
			? `\n${info}${isMultiSegmentRoll && !hasComment ? "\n" : ""}`
			: "\n";
		return `${headerLine}${infoLine}${this.parser}${linkToOriginal}`;
	}

	private convertCustomCriticalToCompare(custom: CustomCriticalRoll): ComparedValue {
		const compare: ComparedValue = {
			sign: custom.sign,
			value: Number.parseInt(custom.value, 10),
		};
		if (custom.dice) {
			compare.originalDice = custom.dice.originalDice;
			compare.rollValue = custom.dice.rollValue;
		}
		return compare;
	}
}

/** Moves the shared roll symbol after the header values starting a template line: `{{player}} ※ …`. */
function symbolAfterHeader(line: string) {
	const symbol = /^([※◈✓✕])\s*/.exec(line);
	if (!symbol) return line;
	const [head, body] = leadingHeader(line.slice(symbol[0].length));
	return head ? `${head.trimEnd()} ${symbol[1]} ${body.trimStart()}` : line;
}
