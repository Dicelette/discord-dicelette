import type { ApiGuildData } from "@dicelette/types";
import {
	Box,
	FormControlLabel,
	Stack,
	Switch,
	useMediaQuery,
	useTheme,
} from "@mui/material";
import { SectionTitle, SortOrderSelect, useI18n } from "@shared";
import { memo } from "react";
import { type Control, Controller, useWatch } from "react-hook-form";
import RollDisplayFields, { templateError } from "./RollDisplayFields";
import RollDisplayPreview from "./RollDisplayPreview";

const layoutSx = {
	display: "grid",
	gap: 3,
	alignItems: "start",
	gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 1fr) 380px" },
} as const;
const previewColumnSx = { position: { lg: "sticky" }, top: { lg: 16 } } as const;

interface Props {
	control: Control<ApiGuildData>;
}

function RollDisplay({ control }: Props) {
	const { t } = useI18n();
	const rollDisplay = useWatch({ control, name: "rollDisplay" });
	const disableCompare = useWatch({ control, name: "disableCompare" });
	const timestamp = useWatch({ control, name: "timestamp" });
	const sortOrder = useWatch({ control, name: "sortOrder" });
	const sideBySide = useMediaQuery(useTheme().breakpoints.up("lg"));

	const switchField = (name: "timestamp" | "disableCompare", label: string) => (
		<Controller
			name={name}
			control={control}
			render={({ field }) => (
				<FormControlLabel
					control={
						<Switch
							checked={!!field.value}
							onChange={(e) => field.onChange(e.target.checked)}
						/>
					}
					label={t(label)}
				/>
			)}
		/>
	);

	return (
		<>
			<SectionTitle>{t("config.sections.rollDisplay")}</SectionTitle>
			<Box sx={layoutSx}>
				<Stack spacing={2}>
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
							<RollDisplayFields
								value={field.value}
								onChange={field.onChange}
								hideLabels={!!disableCompare}
								compareToggle={switchField(
									"disableCompare",
									"config.fields.disableCompare"
								)}
								timestampToggle={switchField("timestamp", "config.fields.timestamp")}
								sortField={
									<Controller
										name="sortOrder"
										control={control}
										render={({ field: sort }) => (
											<SortOrderSelect value={sort.value} onChange={sort.onChange} />
										)}
									/>
								}
								compact={sideBySide}
							/>
						)}
					/>
				</Stack>
				<RollDisplayPreview
					sx={previewColumnSx}
					rollDisplay={rollDisplay}
					timestamp={timestamp}
					disableCompare={disableCompare}
					sortOrder={sortOrder}
				/>
			</Box>
		</>
	);
}

export default memo(RollDisplay);
