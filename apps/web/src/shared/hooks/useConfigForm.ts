import { type ApiGuildData, MESSAGE_CHANNEL_TYPES } from "@dicelette/types";
import { useEffect, useMemo } from "react";
import { useForm, useFormState } from "react-hook-form";
import type { Channel } from "../types";

export function useConfigForm(config: ApiGuildData, channels: Channel[]) {
	const { control, handleSubmit, reset } = useForm<ApiGuildData>({
		defaultValues: config,
	});

	const { isDirty } = useFormState({ control });

	useEffect(() => {
		reset(config);
	}, [config, reset]);

	useEffect(() => {
		if (!isDirty) return;
		const handler = (e: BeforeUnloadEvent) => {
			e.preventDefault();
		};
		window.addEventListener("beforeunload", handler);
		return () => window.removeEventListener("beforeunload", handler);
	}, [isDirty]);

	const messageChannels = useMemo(
		() => channels.filter((c) => MESSAGE_CHANNEL_TYPES.includes(c.type)),
		[channels]
	);

	return { control, handleSubmit, isDirty, reset, messageChannels };
}
