import "@fontsource-variable/atkinson-hyperlegible-next/wght.css";
import "@fontsource-variable/victor-mono/wght.css";
import "@fontsource-variable/karla/wght.css";
import { CssBaseline, createTheme, ThemeProvider } from "@mui/material";
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { z } from "zod";
import App from "./App";
import { AuthProvider, I18nProvider, ToastProvider } from "./providers";
import { ErrorBoundary } from "./shared";
import "./styles.css";

/** Skips core's zod schemas' `Function("")` JIT probe, which a strict CSP reports as a blocked script-src eval
 * even though the throw is caught; zod reads `jitless` from `globalThis` regardless of which bundle imports it. */
z.config({ jitless: true });

const headingFont = { fontFamily: '"Karla Variable", "Inter", sans-serif' };

const theme = createTheme({
	cssVariables: {
		colorSchemeSelector: "data",
	},
	typography: {
		fontFamily: '"Atkinson Hyperlegible Next Variable", "Inter", sans-serif',
		h1: {
			...headingFont,
		},
		h2: {
			...headingFont,
		},
		h3: {
			...headingFont,
		},
		h4: {
			...headingFont,
		},
		h5: {
			...headingFont,
		},
		h6: {
			...headingFont,
		},
	},
	components: {
		MuiButton: { styleOverrides: { root: { textTransform: "none" } } },
		MuiTab: { styleOverrides: { root: { textTransform: "none" } } },
		MuiPaper: {
			styleOverrides: {
				// Flat bordered cards; menus and dialogs keep their higher elevation shadow.
				elevation1: ({ theme }) => ({
					boxShadow: "none",
					border: `1px solid ${theme.vars?.palette.divider ?? theme.palette.divider}`,
				}),
			},
		},
		MuiAccordion: {
			styleOverrides: {
				root: ({ theme }) => ({
					"&&": { borderRadius: theme.shape.borderRadius },
					"&::before": { display: "none" },
				}),
			},
		},
		MuiInputBase: {
			styleOverrides: {
				input: {
					fontFamily: '"Victor Mono Variable", monospace',
				},
			},
		},
		MuiChip: {
			styleOverrides: {
				sizeSmall: ({ theme }) => ({
					height: 28,
					fontSize: theme.typography.pxToRem(14),
				}),
				root: {
					variants: [
						{ props: { size: "small" }, style: { "& .MuiChip-icon": { fontSize: 19 } } },
						{
							props: { size: "small" },
							style: { "& .MuiChip-deleteIcon": { fontSize: 19 } },
						},
					],
				},
			},
		},
	},
	colorSchemes: {
		dark: {
			palette: {
				primary: { main: "#D46BD4" },
				secondary: { main: "#e1c0f5" },
				background: {
					default: "var(--bg-default)",
					paper: "var(--bg-paper)",
				},
				text: {
					primary: "rgba(255, 255, 255, 0.87)",
					secondary: "rgba(255, 255, 255, 0.6)",
				},
			},
		},
		light: {
			palette: {
				primary: { main: "#960ea5" },
				secondary: { main: "#d500f9" },
			},
		},
	},
});

ReactDOM.createRoot(document.getElementById("root")!).render(
	<React.StrictMode>
		<I18nProvider>
			<ThemeProvider theme={theme}>
				<CssBaseline enableColorScheme />
				<ToastProvider>
					<ErrorBoundary>
						<BrowserRouter>
							<AuthProvider>
								<App />
							</AuthProvider>
						</BrowserRouter>
					</ErrorBoundary>
				</ToastProvider>
			</ThemeProvider>
		</I18nProvider>
	</React.StrictMode>
);
