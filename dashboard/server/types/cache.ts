import { LRUCache } from "lru-cache";
import type { ApiCharacter, DiscordGuild } from "./types";

/** Cache TTL: 5 min for character sheets */
export const CHAR_CACHE_TTL = 5 * 60 * 1000;
/** Cache TTL: 5 min for permissions */
export const PERM_CACHE_TTL = 5 * 60 * 1000;
export const USER_GUILD_CACHE_TTL_MS = 5 * 60 * 1000;

function indexAdd(index: Map<string, Set<string>>, guildId: string, key: string) {
	let set = index.get(guildId);
	if (!set) {
		set = new Set();
		index.set(guildId, set);
	}
	set.add(key);
}

function indexRemove(index: Map<string, Set<string>>, guildId: string, key: string) {
	const set = index.get(guildId);
	if (!set) return;
	set.delete(key);
	if (set.size === 0) index.delete(guildId);
}

function guildIdOf(key: string): string {
	const i = key.indexOf(":");
	return i === -1 ? key : key.slice(0, i);
}

/** TTL cache whose entries can be dropped per guild. */
function guildCache<V extends {}>(
	ttl: number,
	max: number,
	guildOf: (key: string) => string
) {
	const byGuild = new Map<string, Set<string>>();
	const store = new LRUCache<string, V>({
		max,
		ttl,
		dispose: (_value, key) => indexRemove(byGuild, guildOf(key), key),
	});
	return {
		get: (key: string) => store.get(key),
		set(key: string, value: V): void {
			store.set(key, value);
			indexAdd(byGuild, guildOf(key), key);
		},
		delete: (key: string) => store.delete(key),
		deleteGuild(guildId: string): void {
			for (const key of [...(byGuild.get(guildId) ?? [])]) store.delete(key);
		},
		get size(): number {
			return store.size;
		},
	};
}

/** Character-sheet cache. Keys: `${guildId}:${userId}` or `${guildId}:*all*`. */
export const charCache = guildCache<ApiCharacter[]>(CHAR_CACHE_TTL, 5000, guildIdOf);

/** Set of cache keys that must bypass the Discord message cache on next read */
const forceRefreshStore = new Set<string>();
const forceRefreshByGuild = new Map<string, Set<string>>();

export const charForceRefresh = {
	add(key: string): void {
		forceRefreshStore.add(key);
		indexAdd(forceRefreshByGuild, guildIdOf(key), key);
	},
	delete(key: string): boolean {
		const had = forceRefreshStore.delete(key);
		if (had) indexRemove(forceRefreshByGuild, guildIdOf(key), key);
		return had;
	},
	has(key: string): boolean {
		return forceRefreshStore.has(key);
	},
	deleteGuild(guildId: string): void {
		const keys = forceRefreshByGuild.get(guildId);
		if (!keys) return;
		for (const key of keys) forceRefreshStore.delete(key);
		forceRefreshByGuild.delete(guildId);
	},
};

/** Permission cache. Keys end with `:${guildId}`. */
function permGuildIdOf(key: string): string {
	const i = key.lastIndexOf(":");
	// For channel keys we want the guildId, not the channelId. Walk back one more segment.
	if (key.startsWith("channel:")) {
		const prev = key.lastIndexOf(":", i - 1);
		return key.slice(prev + 1, i);
	}
	return key.slice(i + 1);
}

export const permCache = guildCache<boolean>(PERM_CACHE_TTL, 10_000, permGuildIdOf);

export const userGuildCache = new LRUCache<string, DiscordGuild[]>({
	max: 5000,
	ttl: USER_GUILD_CACHE_TTL_MS,
});
