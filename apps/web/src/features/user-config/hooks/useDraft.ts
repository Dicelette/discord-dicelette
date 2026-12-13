import { useState } from "react";

/** Local draft of a field, replaced whenever the committed value changes (e.g. on reset). */
export function useDraft(value: string) {
	const [committed, setCommitted] = useState(value);
	const [draft, setDraft] = useState(value);
	if (committed !== value) {
		setCommitted(value);
		setDraft(value);
	}
	return [draft, setDraft] as const;
}
