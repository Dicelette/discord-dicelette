import type { NextFunction, Request, Response } from "express";
import { describe, expect, it } from "vitest";
import { makeRateLimit } from "../rateLimit";

function hit(limit: ReturnType<typeof makeRateLimit>, userId: string) {
	let status = 200;
	const res = {
		setHeader: () => res,
		status: (code: number) => {
			status = code;
			return res;
		},
		json: () => res,
	} as unknown as Response;
	limit({ auth: { userId } } as Request, res, (() => {}) as NextFunction);
	return status;
}

describe("makeRateLimit", () => {
	it("blocks past the limit, per user, until the window passes", async () => {
		const limit = makeRateLimit(2, 50);
		expect([hit(limit, "a"), hit(limit, "a"), hit(limit, "a")]).toEqual([200, 200, 429]);
		expect(hit(limit, "b")).toBe(200);
		await new Promise((resolve) => setTimeout(resolve, 60));
		expect(hit(limit, "a")).toBe(200);
	});
});
