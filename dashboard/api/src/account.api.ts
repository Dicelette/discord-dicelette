import { createAuthEndpoint } from "./api-builder";
import { api } from "./client";
import type {
	ApiAccountData,
	ApiAccountSettings,
	ApiCharacter,
	ApiImportSources,
	ApiValidationResult,
} from "./types";

const validateEntriesRaw = createAuthEndpoint<ApiValidationResult>(
	api,
	"post",
	"/account/validate-entries"
);

export const accountApi = {
	get: createAuthEndpoint<ApiAccountSettings>(api, "get", "/account"),
	update: createAuthEndpoint<ApiAccountSettings>(api, "patch", "/account"),
	getData: createAuthEndpoint<ApiAccountData>(api, "get", "/account/data"),
	getCharacters: (guildId: string) =>
		api.get<ApiCharacter[]>(`/account/characters/${guildId}`),
	deleteData: createAuthEndpoint<void>(api, "delete", "/account/data"),
	importSources: createAuthEndpoint<ApiImportSources>(
		api,
		"get",
		"/account/import-sources"
	),
	validateEntries: (
		type: "snippets" | "attributes",
		entries: Record<string, unknown>,
		attributes?: Record<string, number | string>,
		replaceUnknown?: string
	) => validateEntriesRaw({ type, entries, attributes, ignoreNotfound: replaceUnknown }),
};
