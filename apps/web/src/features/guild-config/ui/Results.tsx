import { type ApiGuildData, DEFAULT_DELETE_AFTER } from "@dicelette/types";
import { Box, FormControlLabel, Switch } from "@mui/material";
import {
	type Channel,
	ChannelSelect,
	formatDuration,
	millisecondsToSeconds,
	NumberField,
	SectionTitle,
	secondsToMilliseconds,
	useI18n,
} from "@shared";
import { memo } from "react";
import { type Control, Controller, useController, useWatch } from "react-hook-form";

const deleteBoxSx = { mt: 3 } as const;

interface Props {
	control: Control<ApiGuildData>;
	messageChannels: Channel[];
	allChannels?: Channel[];
}

function Results({ control, messageChannels, allChannels }: Props) {
	const { t } = useI18n();
	const disableThread = useWatch({ control, name: "disableThread" });
	const { field: rollChannel } = useController({ control, name: "rollChannel" });

	const savingActive = !disableThread;

	return (
		<>
			<SectionTitle>{t("config.sections.results")}</SectionTitle>
			<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
				<Controller
					name="disableThread"
					control={control}
					render={({ field }) => (
						<FormControlLabel
							control={
								<Switch
									checked={!!field.value}
									onChange={(e) => {
										field.onChange(e.target.checked);
										if (e.target.checked) rollChannel.onChange("");
									}}
								/>
							}
							label={t("config.fields.disableThread")}
						/>
					)}
				/>

				<Controller
					name="keepInput"
					control={control}
					render={({ field }) => (
						<FormControlLabel
							control={
								<Switch
									checked={!!field.value}
									onChange={(e) => field.onChange(e.target.checked)}
								/>
							}
							label={t("config.fields.keepInput")}
						/>
					)}
				/>

				{savingActive && (
					<>
						<ChannelSelect
							label={t("config.fields.rollChannel")}
							value={rollChannel.value}
							channels={messageChannels}
							allChannels={allChannels}
							onChange={(v) => rollChannel.onChange(v ?? "")}
						/>

						<Controller
							name="context"
							control={control}
							render={({ field }) => (
								<FormControlLabel
									control={
										<Switch
											checked={!!field.value}
											onChange={(e) => field.onChange(e.target.checked || false)}
										/>
									}
									label={t("config.fields.context")}
								/>
							)}
						/>

						<Controller
							name="linkToLogs"
							control={control}
							render={({ field }) => (
								<FormControlLabel
									control={
										<Switch
											checked={!!field.value}
											onChange={(e) => field.onChange(e.target.checked || false)}
										/>
									}
									label={t("config.fields.linkToLogs")}
								/>
							)}
						/>
					</>
				)}
			</div>

			{savingActive && (
				<Box sx={deleteBoxSx}>
					<Controller
						name="deleteAfter"
						control={control}
						render={({ field }) => {
							const secondsValue = millisecondsToSeconds(
								field.value ?? DEFAULT_DELETE_AFTER
							);

							return (
								<NumberField
									size="small"
									label={t("config.fields.deleteAfter")}
									value={secondsValue}
									min={0}
									max={3600}
									helperText={
										secondsValue
											? t("config.fields.deleteAfterHelper", {
													duration: formatDuration(secondsValue),
												})
											: t("config.fields.deleteAfterDisabled")
									}
									onValueChange={(value) => {
										field.onChange(secondsToMilliseconds(value));
									}}
								/>
							);
						}}
					/>
				</Box>
			)}
		</>
	);
}

export default memo(Results);
