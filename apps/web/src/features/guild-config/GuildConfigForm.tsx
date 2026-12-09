import type { ApiGuildData } from "@dicelette/types";
import { Box, Paper, Stack } from "@mui/material";
import { ConfigFormFooter, useConfigForm, useI18n } from "@shared";
import { useCallback, useMemo } from "react";
import { FormAccordion } from "../user-config/ui/atoms";
import Links from "../user-config/ui/sections/Links";
import { DEFAULT_TEMPLATE } from "../user-config/utils";
import { useGuildConfig } from "./context";
import {
	Channels,
	DashboardAccess,
	DiceBehaviour,
	General,
	HiddenRolls,
	Results,
	RollDisplay,
	StripOOC,
} from "./ui";

const paperSx = { p: 3 } as const;

/** `server`: server settings; `display`: roll results (threads, display, pity, hidden rolls). */
export default function GuildConfigForm({
	page = "server",
}: {
	page?: "server" | "display";
}) {
	const { t } = useI18n();
	const {
		config,
		channels,
		roles,
		isStrictAdmin,
		saving,
		saveSuccess,
		onSave,
		templateState,
	} = useGuildConfig();

	const { control, handleSubmit, reset, textChannels, isDirty } = useConfigForm(
		config,
		channels
	);

	const isTemplateDirty = useMemo(() => {
		const saved = config?.createLinkTemplate ?? DEFAULT_TEMPLATE;
		return JSON.stringify(templateState.value) !== JSON.stringify(saved);
	}, [templateState.value, config?.createLinkTemplate]);

	const handleSaveAndReset = useCallback(
		async (data: ApiGuildData) => {
			await onSave({
				...data,
				createLinkTemplate: templateState.value,
			});
			reset(data);
		},
		[onSave, templateState.value, reset]
	);

	if (!config) return null;

	return (
		<Stack spacing={2}>
			<Box component="form" onSubmit={handleSubmit(handleSaveAndReset)}>
				<Stack spacing={2}>
					{page === "display" ? (
						<>
							<Paper sx={paperSx}>
								<Results
									control={control}
									textChannels={textChannels}
									allChannels={channels}
								/>
							</Paper>
							<Paper sx={paperSx}>
								<RollDisplay control={control} />
							</Paper>
							<FormAccordion title={t("config.sections.diceBehaviour")}>
								<DiceBehaviour control={control} />
							</FormAccordion>
							<FormAccordion title={t("config.sections.hiddenRolls")}>
								<HiddenRolls
									control={control}
									textChannels={textChannels}
									allChannels={channels}
								/>
							</FormAccordion>
							<Links isTemplate={true} state={templateState} />
						</>
					) : (
						<>
							<Paper sx={paperSx}>
								<DashboardAccess
									control={control}
									roles={roles}
									isStrictAdmin={isStrictAdmin}
								/>
							</Paper>
							<Paper sx={paperSx}>
								<General control={control} />
							</Paper>
							<Paper sx={paperSx}>
								<Channels
									control={control}
									textChannels={textChannels}
									allChannels={channels}
								/>
							</Paper>

							<Paper sx={paperSx}>
								<StripOOC
									control={control}
									channels={channels}
									textChannels={textChannels}
								/>
							</Paper>
						</>
					)}
				</Stack>

				<ConfigFormFooter
					isDirty={isDirty || (page === "display" && isTemplateDirty)}
					saving={saving}
					onReset={() => {
						reset();
						templateState.setValue(config.createLinkTemplate ?? DEFAULT_TEMPLATE);
					}}
					saveSuccess={saveSuccess}
				/>
			</Box>
		</Stack>
	);
}
