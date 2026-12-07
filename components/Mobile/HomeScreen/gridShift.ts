export interface SlotShift {
	/** Map of old slot index -> new slot index for every displaced occupant. */
	moves: Map<number, number>;
}

/**
 * Compute minimal iOS 18 free-placement displacement when placing an app onto `toIndex`
 * inside a page `[base, limit)`.
 *
 * - Empty target cell: zero other apps move.
 * - Occupied target cell: finds the nearest empty slot backward (-1) or forward (+1)
 *   within `[base, limit)` (treating `vacatedIndex` on the same page as empty), and
 *   shifts ONLY the contiguous occupied run toward that nearest gap.
 * - Tie-breaker: prefers moving toward `vacatedIndex` if on the same page, else forward (+1).
 * - Returns `null` when the target page has no empty slots left.
 */
export function computeOccupiedShift(
	occupiedPositions: ReadonlySet<number>,
	toIndex: number,
	base: number,
	limit: number,
	vacatedIndex: number | null
): SlotShift | null {
	if (toIndex < base || toIndex >= limit) return null;

	const isOccupied = (pos: number) => pos !== vacatedIndex && occupiedPositions.has(pos);

	if (!isOccupied(toIndex)) {
		return { moves: new Map() };
	}

	let emptyLeft = -1;
	for (let p = toIndex - 1; p >= base; p -= 1) {
		if (!isOccupied(p)) {
			emptyLeft = p;
			break;
		}
	}

	let emptyRight = -1;
	for (let p = toIndex + 1; p < limit; p += 1) {
		if (!isOccupied(p)) {
			emptyRight = p;
			break;
		}
	}

	if (emptyLeft === -1 && emptyRight === -1) {
		return null;
	}

	const distLeft = emptyLeft === -1 ? Number.POSITIVE_INFINITY : toIndex - emptyLeft;
	const distRight = emptyRight === -1 ? Number.POSITIVE_INFINITY : emptyRight - toIndex;

	let step: -1 | 1;
	if (distLeft < distRight) {
		step = -1;
	} else if (distRight < distLeft) {
		step = 1;
	} else if (vacatedIndex !== null) {
		step = vacatedIndex < toIndex ? -1 : 1;
	} else {
		step = 1;
	}

	const gap = step === -1 ? emptyLeft : emptyRight;
	const moves = new Map<number, number>();
	for (let cursor = gap - step; cursor !== toIndex - step; cursor -= step) {
		moves.set(cursor, cursor + step);
	}
	return { moves };
}
