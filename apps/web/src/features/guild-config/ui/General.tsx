import type { ApiGuildData } from "@dicelette/types";
import { Autocomplete, TextField } from "@mui/material";
import {
	type Channel,
	ChannelSelect,
	SectionTitle,
	SortOrderSelect,
	useI18n,
} from "@shared";
import { memo } from "react";
import { type Control, Controller } from "react-hook-form";

const DISCORD_LOCALES = [
	{ value: "en-US", label: "English" },
	{ value: "fr", label: "Français" },
];

interface Props {
	control: Control<ApiGuildData>;
	textChannels: Channel[];
	allChannels?: Channel[];
}

function General({ control, textChannels, allChannels }: Props) {
	const { t } = useI18n();

	return (
		<>
			<SectionTitle>{t("config.sections.general")}</SectionTitle>
			<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
				<Controller
					name="lang"
					control={control}
					render={({ field }) => {
						const selected =
							DISCORD_LOCALES.find((l) => l.value === (field.value ?? "en-US")) ??
							DISCORD_LOCALES[0];
						return (
							<Autocomplete
								fullWidth
								size="small"
								disableClearable
								options={DISCORD_LOCALES}
								getOptionLabel={(l) => l.label}
								value={selected}
								onChange={(_, newValue) => field.onChange(newValue.value)}
								renderInput={(params) => (
									<TextField
										{...params}
										label={t("config.fields.lang")}
										slotProps={{
											...params.slotProps,
											input: { ...params.slotProps.input },
											htmlInput: { ...params.slotProps.htmlInput, readOnly: true },
										}}
									/>
								)}
							/>
						);
					}}
				/>
				<Controller
					name="sortOrder"
					control={control}
					render={({ field }) => (
						<SortOrderSelect value={field.value} onChange={field.onChange} />
					)}
				/>
				<Controller
					name="logs"
					control={control}
					render={({ field }) => (
						<ChannelSelect
							label={t("config.fields.logs")}
							value={field.value}
							channels={textChannels}
							allChannels={allChannels}
							onChange={(v) => field.onChange(v ?? "")}
						/>
					)}
				/>
			</div>
		</>
	);
}

export default memo(General);
