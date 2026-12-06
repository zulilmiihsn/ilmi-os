'use client';

import { useEffect, useRef, type RefObject } from 'react';

/**
 * Return keyboard focus to the element that opened a dialog when it closes.
 *
 * The opener cannot be read as `document.activeElement` when the dialog
 * mounts: the dialog's own autofocus moves focus first. Instead, the last two
 * focus targets are tracked; if focus is already inside the dialog when it
 * opens, the previous target is the opener.
 */
export function useRestoreFocus(active: boolean, rootRef?: RefObject<HTMLElement | null>): void {
	const historyRef = useRef<(Element | null)[]>([]);
	const initialActiveRef = useRef<HTMLElement | null>(
		typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
			? document.activeElement
			: null
	);

	useEffect(() => {
		const onFocusIn = (event: FocusEvent) => {
			const previous = historyRef.current[0] ?? null;
			historyRef.current = [event.target as Element, previous].slice(0, 2);
		};
		document.addEventListener('focusin', onFocusIn);
		return () => document.removeEventListener('focusin', onFocusIn);
	}, []);

	useEffect(() => {
		if (!active) return;
		const rootEl = rootRef?.current ?? null;
		const [current, previous] = historyRef.current;
		const fallback =
			initialActiveRef.current ??
			(typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
				? document.activeElement
				: null);
		const candidate = current ?? fallback;
		const inside = rootEl !== null && candidate instanceof Node && rootEl.contains(candidate);
		const trigger = inside ? (previous ?? initialActiveRef.current) : candidate;
		return () => {
			if (
				trigger instanceof HTMLElement &&
				trigger.isConnected &&
				!(rootEl !== null && rootEl.contains(trigger))
			) {
				trigger.focus({ preventScroll: true });
			}
		};
	}, [active, rootRef]);
}
