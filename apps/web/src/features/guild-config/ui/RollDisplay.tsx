import type { ApiGuildData } from "@dicelette/types";
import { Box, FormControlLabel, Stack, Switch } from "@mui/material";
import { SectionTitle, useI18n } from "@shared";
import { memo } from "react";
import { type Control, Controller, useWatch } from "react-hook-form";
import RollDisplayFields, { templateError } from "./RollDisplayFields";
import RollDisplayPreview from "./RollDisplayPreview";

interface Props {
	control: Control<ApiGuildData>;
}

function RollDisplay({ control }: Props) {
	const { t } = useI18n();
	const rollDisplay = useWatch({ control, name: "rollDisplay" });
	const disableCompare = useWatch({ control, name: "disableCompare" });
	const timestamp = useWatch({ control, name: "timestamp" });

	return (
		<>
			<SectionTitle>{t("config.sections.rollDisplay")}</SectionTitle>
			<Stack spacing={2}>
				<Box>
					<Controller
						name="timestamp"
						control={control}
						render={({ field }) => (
							<FormControlLabel
								control={
									<Switch
										checked={!!field.value}
										onChange={(e) => field.onChange(e.target.checked)}
									/>
								}
								label={t("config.fields.timestamp")}
							/>
						)}
					/>
				</Box>
				<Box>
					<Controller
						name="disableCompare"
						control={control}
						render={({ field }) => (
							<FormControlLabel
								control={
									<Switch
										checked={!!field.value}
										onChange={(e) => field.onChange(e.target.checked || false)}
									/>
								}
								label={t("config.fields.disableCompare")}
							/>
						)}
					/>
				</Box>
				<Controller
					name="rollDisplay"
					control={control}
					rules={{
						validate: (value) => {
							const error = value?.advanced && templateError(value.template);
							return !error || t(error);
						},
					}}
					render={({ field }) => (
						<RollDisplayFields value={field.value} onChange={field.onChange} />
					)}
				/>

				<RollDisplayPreview
					rollDisplay={rollDisplay}
					timestamp={timestamp}
					disableCompare={disableCompare}
				/>
			</Stack>
		</>
	);
}

export default memo(RollDisplay);
