export const DEFAULT_MAILBOXES_WIDTH = 204;
export const MIN_MAILBOXES_WIDTH = 156;
export const MAX_MAILBOXES_WIDTH = 320;

export const DEFAULT_LIST_WIDTH = 296;
export const MIN_LIST_WIDTH = 220;
export const MAX_LIST_WIDTH = 460;

export const MIN_DETAIL_WIDTH = 260;

export function clampMailboxesWidth(
	requested: number,
	listWidth: number,
	containerWidth: number
): number {
	const safeRequested = Number.isFinite(requested)
		? Math.round(requested)
		: DEFAULT_MAILBOXES_WIDTH;
	const maxByContainer =
		containerWidth > 0
			? Math.max(MIN_MAILBOXES_WIDTH, Math.floor(containerWidth - listWidth - MIN_DETAIL_WIDTH))
			: MAX_MAILBOXES_WIDTH;
	const upperBound = Math.min(MAX_MAILBOXES_WIDTH, maxByContainer);
	return Math.max(MIN_MAILBOXES_WIDTH, Math.min(upperBound, safeRequested));
}

export function clampListWidth(
	requested: number,
	mailboxesWidth: number,
	containerWidth: number
): number {
	const safeRequested = Number.isFinite(requested) ? Math.round(requested) : DEFAULT_LIST_WIDTH;
	const maxByContainer =
		containerWidth > 0
			? Math.max(MIN_LIST_WIDTH, Math.floor(containerWidth - mailboxesWidth - MIN_DETAIL_WIDTH))
			: MAX_LIST_WIDTH;
	const upperBound = Math.min(MAX_LIST_WIDTH, maxByContainer);
	return Math.max(MIN_LIST_WIDTH, Math.min(upperBound, safeRequested));
}
