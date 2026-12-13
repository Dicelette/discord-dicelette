import { useEffect } from "react";

/** Reports the unsaved state of a form to its parent, cleared on unmount. */
export function useDirtyReport(
	isDirty: boolean,
	onDirtyChange?: (dirty: boolean) => void
) {
	useEffect(() => {
		onDirtyChange?.(isDirty);
		return () => onDirtyChange?.(false);
	}, [isDirty, onDirtyChange]);
}
