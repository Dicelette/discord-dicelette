import { naturalDice, type Resultat, roll } from "@dicelette/core";
import { MersenneTwister19937 } from "random-js";

/** Kept dice of every roll in the result. */
export function dieValues(res: Resultat): number[] {
	return (res.rolls ?? []).flatMap((r) => naturalDice(r));
}

/** First seeded roll accepted by `accept`, so tests stay deterministic. */
export function rollUntil(
	dice: string,
	accept: (res: Resultat) => boolean = () => true
): Resultat {
	for (let seed = 1; seed < 5000; seed++) {
		const res = roll(dice, MersenneTwister19937.seed(seed));
		if (res && accept(res)) return res;
	}
	throw new Error(`No seed found for ${dice}`);
}
