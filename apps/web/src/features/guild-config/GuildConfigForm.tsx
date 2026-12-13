import type { ApiGuildData } from "@dicelette/types";
import { Box, Paper, Stack } from "@mui/material";
import { ConfigFormFooter, useConfigForm, useDirtyReport, useI18n } from "@shared";
import { useCallback, useMemo } from "react";
import { FormAccordion } from "../user-config/ui/atoms";
import Links from "../user-config/ui/sections/Links";
import { DEFAULT_TEMPLATE } from "../user-config/utils";
import { useGuildConfig } from "./context";
import {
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
	onDirtyChange,
}: {
	page?: "server" | "display";
	onDirtyChange?: (dirty: boolean) => void;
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

	const { control, handleSubmit, reset, messageChannels, isDirty } = useConfigForm(
		config,
		channels
	);

	const isTemplateDirty = useMemo(() => {
		const saved = config?.createLinkTemplate ?? DEFAULT_TEMPLATE;
		return JSON.stringify(templateState.value) !== JSON.stringify(saved);
	}, [templateState.value, config?.createLinkTemplate]);

	const formDirty = isDirty || (page === "display" && isTemplateDirty);
	useDirtyReport(formDirty, onDirtyChange);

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
							<FormAccordion title={t("config.sections.diceBehaviour")}>
								<DiceBehaviour control={control} />
							</FormAccordion>
							<Paper sx={paperSx}>
								<Results
									control={control}
									messageChannels={messageChannels}
									allChannels={channels}
								/>
							</Paper>
							<Paper sx={paperSx}>
								<RollDisplay control={control} />
							</Paper>
							<FormAccordion title={t("config.sections.hiddenRolls")}>
								<HiddenRolls
									control={control}
									messageChannels={messageChannels}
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
								<General
									control={control}
									messageChannels={messageChannels}
									allChannels={channels}
								/>
							</Paper>
							<FormAccordion title={t("config.stripOOC.title")}>
								<StripOOC
									control={control}
									channels={channels}
									messageChannels={messageChannels}
								/>
							</FormAccordion>
						</>
					)}
				</Stack>

				<ConfigFormFooter
					isDirty={formDirty}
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
