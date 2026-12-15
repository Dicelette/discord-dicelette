import type { NextFunction, Request, Response } from "express";
import { LRUCache } from "lru-cache";

export function makeRateLimit(max: number, windowMs: number) {
	// A bucket expires once its last hit leaves the window.
	const buckets = new LRUCache<string, number[]>({ max: 10_000, ttl: windowMs });

	return function rateLimit(req: Request, res: Response, next: NextFunction): void {
		const key = req.auth?.userId ?? req.ip ?? "anon";
		const now = Date.now();
		const cutoff = now - windowMs;
		const hits = (buckets.get(key) ?? []).filter((t) => t > cutoff);
		if (hits.length >= max) {
			const retryAfter = Math.ceil((hits[0] - cutoff) / 1000);
			res.setHeader("Retry-After", String(retryAfter));
			res.status(429).json({ error: "Too many requests, please slow down." });
			return;
		}
		hits.push(now);
		buckets.set(key, hits);
		next();
	};
}

/** 5 req/min per user for /api/auth/guilds/refresh — protects Discord OAuth calls. */
export const refreshRateLimit = makeRateLimit(5, 60_000);
