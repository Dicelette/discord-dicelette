import {
	type ComparedValue,
	type CustomCritical,
	DiceTypeError,
	DiscordPresenter,
	type DiscordPresenterOptions,
	formatCompared,
	formatComparisons,
	isNumber,
	matchComparison,
	naturalDice,
	type Resultat,
	rolledTotal,
	type ShownComparison,
} from "@dicelette/core";
import {
	AND,
	type CustomCriticalRoll,
	IGNORE_COUNT_KEY,
	type Translation,
} from "@dicelette/types";
import { evaluate } from "mathjs";
import type { Server } from "./interfaces";
import { asciiSign, createUrl, timestamp } from "./utils";
import "uniformize";
import { ln } from "@dicelette/localization";
import { logger, PARSE_RESULT_PATTERNS } from "@dicelette/utils";

function isResolvedComparator(rollValue?: string, originalDice?: string): boolean {
	if (originalDice || rollValue === undefined) return true;
	if (isNumber(rollValue)) return true;
	try {
		return typeof evaluate(rollValue) === "number";
	} catch {
		return false;
	}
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

	constructor(
		result: Resultat | undefined,
		data: Server,
		critical?: { failure?: number; success?: number; onResult?: boolean },
		charName?: string,
		infoRoll?: { name: string; standardized: string },
		customCritical?: Record<string, CustomCritical>,
		opposition?: ComparedValue,
		statsPerSegment?: string[]
	) {
		this.data = data;
		this.infoRoll = infoRoll;
		this.ul = ln(data.lang);
		this.resultat = result;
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
		return !this.error
			? `${this.infoRollTotal(true)}${this.parser}`
			: this.errorMessage();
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

	private compareHint() {
		const header = this.headerCompare ?? this.resultat?.compare;
		const isSharedRoll = PARSE_RESULT_PATTERNS.allSharedSymbols.test(
			this.resultat?.result || ""
		);
		if (!header || isSharedRoll) return "";
		return ` (\`${asciiSign(header.sign)} ${formatCompared(header)}\`)`;
	}

	logUrl(url?: string) {
		return {
			result: `${this.infoRollTotal(true, true)}${this.parser}${this.createUrl(undefined, url)}`,
		};
	}
	context(context: { guildId: string; channelId: string; messageId: string }) {
		return {
			result: `${this.infoRollTotal(true, true)}${this.parser}${this.createUrl(context)}`,
		};
	}

	createUrl(
		context?: { guildId: string; channelId: string; messageId: string },
		logUrl?: string
	) {
		return createUrl(this.ul, context, logUrl);
	}
	private parseParenthesis(resultEdited: string) {
		const arrowPos = resultEdited.indexOf(" ⟶");
		if (arrowPos === -1) return resultEdited;
		const diceMatch = PARSE_RESULT_PATTERNS.dynamicDice.exec(this.resultat!.dice);
		if (!diceMatch) return resultEdited;
		const diceOnly = diceMatch[1];
		const parenMatch = PARSE_RESULT_PATTERNS.parenExpression.exec(diceOnly);
		if (!parenMatch) return resultEdited;
		try {
			const expression = parenMatch[1];
			const evaluated = evaluate(expression);
			const simplifiedDice = diceOnly.replace(parenMatch[0], evaluated.toString());
			const beforeArrow = resultEdited.substring(0, arrowPos);
			const afterArrow = resultEdited.substring(arrowPos);
			const dicePos = beforeArrow.indexOf(diceOnly);
			const simplifiedPos = dicePos === -1 ? beforeArrow.indexOf(simplifiedDice) : -1;
			const foundPos = dicePos !== -1 ? dicePos : simplifiedPos;
			const foundDice = dicePos !== -1 ? diceOnly : simplifiedDice;
			const hasComparison =
				foundPos !== -1
					? PARSE_RESULT_PATTERNS.mathsSigns.test(
							beforeArrow.substring(foundPos + foundDice.length)
						)
					: PARSE_RESULT_PATTERNS.mathsSigns.test(beforeArrow.replace(/`/g, ""));

			if (hasComparison) {
				const isMultiSegment = (this.resultat?.result || "").includes(";");
				const isSharedCompareLine =
					isMultiSegment && PARSE_RESULT_PATTERNS.allSharedSymbols.test(beforeArrow);

				if (isSharedCompareLine) {
					const updatedBefore =
						dicePos !== -1 ? beforeArrow.replace(diceOnly, simplifiedDice) : beforeArrow;
					const updatedAfter = afterArrow.replaceAll(diceOnly, simplifiedDice);
					return `${updatedBefore}${updatedAfter}`;
				}
				return resultEdited;
			}
			const sharedPrefixMatch = beforeArrow.match(PARSE_RESULT_PATTERNS.beforeArrow);
			const prefix = sharedPrefixMatch ? sharedPrefixMatch[0] : "";
			const core = beforeArrow.substring(prefix.length);
			const isSharedContext =
				prefix.includes("※") || (this.resultat?.result || "").includes(";");
			let mappedCore: string;
			const mapping = isSharedContext
				? `\`${diceOnly}\` | ${simplifiedDice}`
				: `\`${diceOnly}\` | \`${simplifiedDice}\``;

			if (core.includes(diceOnly)) mappedCore = core.replace(diceOnly, mapping);
			else if (core.includes(simplifiedDice))
				mappedCore = core.replace(simplifiedDice, mapping);
			else mappedCore = mapping;
			return `${prefix}${mappedCore}${afterArrow}`;
		} catch (e) {
			logger.warn("Failed to evaluate dynamic dice expression:", e);
			return resultEdited;
		}
	}
	/** Structured roll of a `;` segment, when core returned one per segment. */
	private segmentRoll(index: number) {
		const { segments, rolls, result = "" } = this.resultat ?? {};
		if (segments) return segments[index]?.roll;
		return rolls?.length === result.split(";").length ? rolls[index] : undefined;
	}

	/** Roll line from its tree; shared segments keep their symbol and comment. */
	private presented(index: number, options: DiscordPresenterOptions = {}) {
		const line = this.segmentRoll(index)?.present(
			new DiscordPresenter({ labels: this.resultat?.labels, ...options })
		);
		const segment = this.resultat?.segments?.[index];
		return line && segment ? `${segment.symbol} ${segment.comment}${line}` : line;
	}

	/** Renders a shared segment from its structured roll: `※` shows `[total]`, `◈` the bare total,
	 * `✓`/`✕` their verdict and comparison. */
	private sharedLine(
		index: number,
		critical?: { failure?: number; success?: number },
		customCritical?: Record<string, CustomCritical>
	): string | undefined {
		const segment = this.resultat?.segments?.[index];
		if (!segment?.roll) return undefined;
		if (segment.compare) {
			const { roll, compare } = segment;
			// `&` stands for the main roll, so its natural dice carry over
			const main = this.resultat?.segments?.[0];
			const natural = [
				...naturalDice(roll),
				...(main?.symbol === "※" && main.roll ? naturalDice(main.roll) : []),
			];
			const verdict =
				this.critical(natural, rolledTotal(roll), critical, customCritical)
					?.successOrFailure ??
				`**${this.ul(segment.symbol === "✓" ? "roll.success" : "roll.failure")}**`;
			const presented = roll.present(
				new DiscordPresenter({ labels: this.resultat?.labels, compare })
			);
			return `◈ ${verdict} — ${presented}`;
		}
		const presented = segment.roll.present(
			new DiscordPresenter({
				labels: this.resultat?.labels,
				total: (roll) =>
					segment.symbol === "◈"
						? `\` ${rolledTotal(roll)} \``
						: `\` [${rolledTotal(roll)}] \``,
			})
		);
		return `${segment.symbol} ${segment.comment}${presented}`;
	}

	private message(result: string, tot?: string | number) {
		if (result.includes("◈")) tot = undefined;
		let resultEdited = `${result.replaceAll(";", "\n").replaceAll(":", " ⟶")}`;
		if (this.resultat?.dice?.includes("("))
			resultEdited = this.parseParenthesis(resultEdited);
		resultEdited = resultEdited.replaceAll(";", "\n").replaceAll(":", " ⟶");
		resultEdited = resultEdited.replaceAll("⁚", ":");
		if (!tot)
			resultEdited = `${resultEdited.replaceAll(PARSE_RESULT_PATTERNS.resultEquals, " = ` $1 `")}`;
		else
			resultEdited = `${resultEdited.replaceAll(PARSE_RESULT_PATTERNS.resultEquals, `${tot}`)}`;
		resultEdited = resultEdited.replaceAll("*", "\\*");
		return resultEdited;
	}

	private parse(
		interaction?: boolean,
		critical?: { failure?: number; success?: number },
		customCritical?: Record<string, CustomCritical>,
		opposition?: ComparedValue
	) {
		if (!this.resultat) return "";
		this.headerCompare = undefined;
		const messageResult = this.resultat.result.split(";");
		const isSharedRoll = messageResult.length > 1;
		let msgSuccess: string;

		if (this.resultat.compare) {
			msgSuccess = this.compare(messageResult, critical, customCritical, opposition);
		} else {
			const hasStatsPerSegment = this.statsPerSegment && this.statsPerSegment.length > 0;
			if (messageResult.length > 1) {
				msgSuccess = "";
				for (let i = 0; i < messageResult.length; i++) {
					let r = messageResult[i];
					const commentIndex = i + this.hiddenSegments;
					if (hasStatsPerSegment && this.commentsPerSegment?.[commentIndex]) {
						const commentToRemove = this.commentsPerSegment[commentIndex];
						r = r.replace(`[${commentToRemove}]`, "").trim();
					}
					const marker = hasStatsPerSegment ? "⚐" : "";
					msgSuccess += `${marker}${this.sharedLine(i) ?? this.presented(i) ?? this.message(r, " = ` [$1] `")}`;
					msgSuccess += "\n";
				}
			} else
				msgSuccess =
					this.sharedLine(0) ??
					this.presented(0) ??
					this.message(this.resultat.result, " = ` [$1] `");
		}
		const comment = this.comment(interaction);
		const finalRes = this.formatMultipleRes(msgSuccess);
		const hasComment = comment.trim().length > 0 && comment !== "_ _";
		const separator = hasComment ? "\n  " : "\n ";
		const joinedRes = finalRes.filter((x) => x.trim().length > 0).join(separator);
		if (hasComment) return ` ${comment} ${joinedRes.trimEnd()}`;
		if (comment === "\n") return `${isSharedRoll ? " " : "\n "}${joinedRes}`;
		return ` ${joinedRes}`;
	}

	/** Rebuilds success/fail/critical message text, accounting for template/dice custom criticals. */
	private comparedSegment(
		r: string,
		critical?: { failure?: number; success?: number },
		customCritical?: Record<string, CustomCritical>,
		index?: number
	): string {
		const line =
			index === undefined ? undefined : this.sharedLine(index, critical, customCritical);
		if (line) return line;
		const cut = r.lastIndexOf(" = ");
		const head = cut === -1 ? r : r.slice(0, cut);
		const tail = cut === -1 ? "" : r.slice(cut + 3);
		const compared = PARSE_RESULT_PATTERNS.comparedTail.exec(tail);
		const total = Number.parseInt(compared?.groups?.total ?? tail, 10) || 0;
		const natural: number[] = [];
		this.naturalDice(r, natural);
		const verdict =
			this.critical(natural, total, critical, customCritical)?.successOrFailure ??
			`**${this.ul(r.startsWith("✓") ? "roll.success" : "roll.failure")}**`;
		const rendered = compared?.groups
			? this.message(
					`${head.replace(PARSE_RESULT_PATTERNS.compareSuffix, "")} = ${total}`,
					` = \`[${total}] ${asciiSign(compared.groups.sign)} ${compared.groups.value}\``
				)
			: this.message(r);
		return rendered.replace(PARSE_RESULT_PATTERNS.formulaDiceSymbols, `◈ ${verdict} —`);
	}

	private compare(
		messageResult: string[],
		critical?: { failure?: number; success?: number },
		customCritical?: Record<string, CustomCritical>,
		opposition?: ComparedValue
	): string {
		let msgSuccess = "";

		for (const [index, r] of messageResult.entries()) {
			if (r.match(PARSE_RESULT_PATTERNS.formulaDiceSymbols)) {
				msgSuccess += `${this.comparedSegment(r, critical, customCritical, index)}\n`;
				continue;
			}
			const segment = this.resultat?.segments?.[index];
			// Shared segments without their own comparison aren't compared
			if (segment && !segment.compare) {
				msgSuccess += `${this.sharedLine(index) ?? this.message(r, " = ` [$1] `")}\n`;
				continue;
			}

			const total = Number.parseInt(r.split(" = ").at(-1) ?? "", 10) || 0;
			const base = this.resultat!.compare!;
			this.assertResolved(base, total);
			const opposed = !!opposition && matchComparison(base.sign, total, base.value);
			const tested = opposed ? opposition : base;
			if (opposed) this.headerCompare ??= opposition;

			const natural: number[] = [];
			this.naturalDice(r, natural, index);
			const crit = this.critical(natural, total, critical, customCritical);
			const verdict =
				crit?.successOrFailure ??
				`**${this.ul(matchComparison(tested.sign, total, tested.value) ? "roll.success" : "roll.failure")}**`;

			const comparisons = this.comparisons(
				tested,
				crit,
				opposed ? base : undefined,
				opposition
			);
			msgSuccess += this.display(index, r, total, verdict, comparisons);
		}

		return msgSuccess;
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

	/** Reads kept dice from the structured roll of segment `index`; shared rolls fall back to the text. */
	private naturalDice(r: string, natural: number[], index?: number) {
		const roll = index === undefined ? undefined : this.segmentRoll(index);
		if (roll) {
			natural.push(...naturalDice(roll));
			return;
		}
		const fromText = r.matchAll(PARSE_RESULT_PATTERNS.naturalDice);
		for (const dice of fromText) natural.push(Number.parseInt(dice[1], 10));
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
					successOrFailure: `**${this.ul("roll.critical.failure")}**`,
				};

			if (success !== undefined && natural.includes(success))
				return {
					isCritical: "success",
					successOrFailure: `**${this.ul("roll.critical.success")}**`,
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

	private display(
		index: number,
		r: string,
		total: number,
		verdict: string,
		comparisons: ShownComparison[]
	): string {
		const presented = this.presented(index, {
			comparisons,
			joiner: AND,
			verdict: () => verdict,
		});
		if (presented) return `${presented}\n`;

		const resMsg = this.message(r, ` = ${formatComparisons(total, comparisons, AND)}`);
		if (resMsg.match(PARSE_RESULT_PATTERNS.formulaDiceSymbols))
			return `${resMsg.replace(PARSE_RESULT_PATTERNS.formulaDiceSymbols, `${verdict} — `)}\n`;
		if (resMsg.startsWith("※")) {
			const withoutSymbol = resMsg.replace(/^※\s*/, "");
			// The engine already embeds the main segment's own comment ahead of the verdict.
			const header =
				PARSE_RESULT_PATTERNS.sharedCommentHeader.exec(withoutSymbol)?.[0] ?? "";
			const rest = withoutSymbol.slice(header.length);
			return `※ ${header}${verdict} — ${rest}\n`;
		}
		if (resMsg.startsWith("◈")) return `${resMsg}\n`;
		return `${verdict} — ${resMsg}\n`;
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

	private formatMultipleRes(msgSuccess: string): string[] {
		const splitted = msgSuccess.split("\n");
		const finalRes = [];
		let segmentIndex = 0;

		for (let res of splitted) {
			const matches = PARSE_RESULT_PATTERNS.diceResultPattern.exec(res);
			if (matches) {
				const { entry, calc } = matches.groups || {};
				const isShared =
					(this.resultat?.result || "").includes(";") ||
					(this.statsPerSegment && this.statsPerSegment.length > 0);
				const hasCompare = !!this.resultat?.compare;
				const isSimpleDynamic =
					!isShared && !hasCompare && !!entry && entry.includes(":");
				const entryIsBracketed = !!entry && /^\s*\[.*\]\s*$/.test(entry);
				const entryHasPipeMapping = !!entry && entry.includes(" | ");
				const entryHasBackticks = !!entry && entry.includes("`");
				if (entry) {
					const entryStr = entry.replaceAll("\\*", "×");
					if (
						!isSimpleDynamic &&
						!(isShared && entryIsBracketed) &&
						!entryHasPipeMapping &&
						!entryHasBackticks
					)
						res = res.replace(entry, `\`${entryStr.trim()}\``);
					else res = res.replace(entry, `${entryStr.trim()}`);
				}
				if (calc && !calc.includes("`")) {
					const calcStr = calc.replaceAll("\\*", "×");
					res = res.replace(calc, `\`${calcStr.trim()}\``);
				}
			}
			res = this.formatCriticalSymbols(res);
			const hasStats = this.statsPerSegment && this.statsPerSegment.length > 0;
			const hasComments = this.commentsPerSegment && this.commentsPerSegment.length > 0;

			if (hasStats || hasComments) {
				const hasSharedSymbol = res.match(PARSE_RESULT_PATTERNS.sharedSymbol);
				const hasMarker = res.startsWith("⚐");
				const isDiceResult = res.includes(" ⟶ ");

				if (hasMarker) res = res.substring(1);

				const index = segmentIndex + this.hiddenSegments;
				if (
					(hasSharedSymbol || hasMarker || isDiceResult) &&
					index <
						Math.max(
							this.statsPerSegment?.length ?? 0,
							this.commentsPerSegment?.length ?? 0
						)
				) {
					const statName = this.statsPerSegment?.[index] || "";
					const commentSource = this.commentsPerSegment?.[index] || "";
					const comment = this.removeIgnore(commentSource) || "";
					this.ignoreCount = this.setIgnoreCount(commentSource);

					const parts: string[] = [];
					if (statName) parts.push(`__${statName}__`);
					if (comment) parts.push(`__${comment}__`);

					if (parts.length > 0) {
						const header = parts.join(" — ");

						const sharedPrefix = PARSE_RESULT_PATTERNS.sharedStartSymbol.exec(res);
						if (sharedPrefix) {
							// The engine already prints a segment's own comment on its line; only the
							// compared (`✓`/`✕`) segments arrive bare.
							const symbol = sharedPrefix[1];
							if (!res.includes(`__${comment}__`))
								res = res.replace(sharedPrefix[0], `${symbol} ${header} — `);
							else if (statName && !res.includes(`__${statName}__`))
								res = res.replace(sharedPrefix[0], `${symbol} __${statName}__ — `);
						} else if (isDiceResult && !hasSharedSymbol) {
							const symbol = segmentIndex === 0 ? "※" : "◈";
							let cleanRes = res;
							if (comment) {
								cleanRes = cleanRes.replace(`__${comment}__ — `, "").trim();
								cleanRes = cleanRes.replace(`[${comment}]`, "").trim();
							}
							if (statName) cleanRes = cleanRes.replace(`__${statName}__`, "").trim();
							cleanRes = cleanRes
								.replace(PARSE_RESULT_PATTERNS.sharedStartSymbol, "")
								.replace(/\s*—\s*/g, " — ")
								.replace(/^—\s*|\s*—$/g, "")
								.replace(/—\s*—/g, "—")
								.trim();
							res = `${symbol} ${header} — ${cleanRes}`;
						}
					}
					segmentIndex++;
				}
			}
			finalRes.push(res.trimStart());
		}
		return finalRes;
	}

	/** Fallback for the segments `compare()` never sees — a shared roll without a global compare. */
	private formatCriticalSymbols(res: string): string {
		return res
			.replace("✕", `◈ **${this.ul("roll.failure")}** —`)
			.replace("✓", `◈ **${this.ul("roll.success")}** —`);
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
