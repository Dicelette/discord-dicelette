import { isNumber } from "@dicelette/core";

export function under(value: unknown, threshold: number): boolean {
	if (!isNumber(value)) return false;
	return Number(value) < threshold;
}
