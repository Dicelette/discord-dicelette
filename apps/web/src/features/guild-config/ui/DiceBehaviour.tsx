import type { ApiGuildData } from "@dicelette/types";
import { NumberField, SectionTitle, useI18n } from "@shared";
import { memo } from "react";
import { type Control, Controller } from "react-hook-form";

interface Props {
	control: Control<ApiGuildData>;
}

function DiceBehaviour({ control }: Props) {
	const { t } = useI18n();

	return (
		<>
			<SectionTitle>{t("config.sections.diceBehaviour")}</SectionTitle>
			<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
				<Controller
					name="pity"
					control={control}
					render={({ field }) => (
						<NumberField
							label={t("config.fields.pity")}
							size="small"
							value={field.value ?? null}
							min={0}
							onValueChange={(e) => field.onChange(e ?? undefined)}
							helperText={t("config.fields.pityHelperText")}
						/>
					)}
				/>
			</div>
		</>
	);
}

export default memo(DiceBehaviour);
