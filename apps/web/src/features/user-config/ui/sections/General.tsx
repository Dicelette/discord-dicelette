import { getUserOption } from "@dicelette/types";
import { Alert, Box, FormControlLabel, Switch, TextField } from "@mui/material";
import { TransWithLink, useI18n } from "@shared";
import { memo, type ReactNode } from "react";
import { GENERAL_KEYS, type GeneralState } from "../../hooks/useGeneralState";
import { FormAccordion } from "../atoms";
import { alertMbSx } from "./styles.ts";

function General({ state, children }: { state: GeneralState; children?: ReactNode }) {
	const { t } = useI18n();
	const { values, errors, saveError, setSaveError, onChange } = state;

	return (
		<FormAccordion title={t("userConfig.sections.general")} defaultExpanded>
			<Box sx={{ display: "flex", flexDirection: "column", gap: 2, pt: 1 }}>
				{children}
				{GENERAL_KEYS.map((key) => {
					const def = getUserOption(key);
					const label = t(`userConfig.${key}.label`);
					if (def.kind === "boolean")
						return (
							<FormControlLabel
								key={key}
								label={label}
								control={
									<Switch
										checked={values[key] === true}
										onChange={(e) => onChange(key, e.target.checked)}
									/>
								}
							/>
						);
					const helperKey = def.helperLink
						? `userConfig.${key}.helper`
						: `userSettings.${key}.description`;
					const helper = def.helperLink ? (
						<TransWithLink
							i18nKey={helperKey}
							href={def.helperLink.href}
							linkText={def.helperLink.text}
						/>
					) : (
						t(helperKey)
					);
					return (
						<TextField
							key={key}
							fullWidth
							size="small"
							label={label}
							value={values[key]}
							onChange={(e) => onChange(key, e.target.value)}
							error={!!errors[key]}
							helperText={errors[key] ?? helper}
							slotProps={{
								input: { sx: { fontFamily: "var(--code-font-family)" } },
							}}
						/>
					);
				})}
			</Box>
			{saveError && (
				<Alert severity="error" sx={alertMbSx} onClose={() => setSaveError(null)}>
					{saveError}
				</Alert>
			)}
		</FormAccordion>
	);
}

export default memo(General);
