import { z } from "zod";

/** Shapes only: the dashboard adds its limits and checks on top. */
export const templateResultSchema = z.strictObject({
	/** Default: `{{info}} {{result}}` */
	results: z.string(),
	/** Default: `[[{{stats}} {{results}}]](<{{link}}>)` */
	final: z.string(),
	/** Default: `; ` */
	joinResult: z.string(),
	format: z.strictObject({
		/** Format when no statistic is used. Default: `__{{stat}}__:` */
		name: z.string(),
		/** Default: `{{info}} -` */
		info: z.string(),
		/** Default: `{{dice}}` */
		dice: z.string(),
		/** Default: `{{original_dice}}` */
		originalDice: z.string(),
		/** Default: `{{character}}` */
		character: z.string(),
	}),
});
export type TemplateResult = z.infer<typeof templateResultSchema>;

export const stripOOCSchema = z.strictObject({
	regex: z.string(),
	forwardId: z.string(),
	threadMode: z.boolean(),
	timer: z.number(),
	categoryId: z.array(z.string()),
});
export type StripOOC = z.infer<typeof stripOOCSchema>;

/** Auto role when a user is created or edited. */
export const autoRoleSchema = z.strictObject({
	dice: z.string().optional(),
	stats: z.string().optional(),
});
export type AutoRole = z.infer<typeof autoRoleSchema>;
