import { closestCenter, pointerWithin, type CollisionDetection } from '@dnd-kit/core';
import type { SortingStrategy } from '@dnd-kit/sortable';
import { IOS_LAYOUT } from '../../../constants';
import { computeOccupiedShift } from './gridShift';

// Helper to generate empty slot IDs
export const getEmptySlotId = (page: number, index: number) => `empty-${page}-${index}`;

// Helper to generate page items (pure function, no hooks).
export const computePageItems = (
	pageIndex: number,
	positions: Record<string, number>,
	appsList: { id: string }[]
) => {
	const items: string[] = [];
	const PAGE_SIZE = pageIndex === 0 ? IOS_LAYOUT.PAGE0_SIZE : IOS_LAYOUT.PAGE1_SIZE;
	const offset =
		pageIndex === 0 ? 0 : IOS_LAYOUT.PAGE1_BASE + (pageIndex - 1) * IOS_LAYOUT.PAGE1_SIZE;

	for (let i = 0; i < PAGE_SIZE; i++) {
		const absoluteIndex = offset + i;
		const app = appsList.find(a => positions[a.id] === absoluteIndex);
		if (app) {
			items.push(app.id);
			continue;
		}
		items.push(getEmptySlotId(pageIndex, i));
	}
	return items;
};

// Helper to compute dock items
export const computeDockItems = (positions: Record<string, number>) => {
	const dock: { id: string; pos: number }[] = [];
	for (const [id, pos] of Object.entries(positions)) {
		if (pos >= IOS_LAYOUT.DOCK_BASE) dock.push({ id, pos });
	}
	dock.sort((a, b) => a.pos - b.pos);
	return dock.map(d => d.id);
};

const IOS_GROUPED_LIGHT_APPS: ReadonlySet<string> = new Set([
	'mail',
	'notes',
	'settings',
	'calendar',
	'reminders',
	'safari',
]);

export const getStatusBarColors = (appId: string | null, darkMode: boolean) => {
	if (!appId) return { backgroundColor: 'transparent', textColor: 'white' };
	if (appId === 'weather') {
		return { backgroundColor: 'transparent', textColor: '#ffffff' };
	}
	if (appId === 'maps') {
		return { backgroundColor: 'transparent', textColor: darkMode ? '#ffffff' : '#000000' };
	}
	if (
		appId === 'terminal' ||
		appId === 'camera' ||
		appId === 'calculator' ||
		appId === 'clock' ||
		appId === 'compass' ||
		appId === 'flappy'
	) {
		return { backgroundColor: '#000000', textColor: '#ffffff' };
	}
	if (!darkMode && IOS_GROUPED_LIGHT_APPS.has(appId)) {
		return { backgroundColor: '#f2f2f7', textColor: '#000000' };
	}
	return {
		backgroundColor: darkMode ? '#000000' : '#ffffff',
		textColor: darkMode ? '#ffffff' : '#000000',
	};
};

/**
 * iOS 18 free-placement grid sorting strategy (same-page AND cross-page):
 * - Hovering over an empty slot (`empty-*`) moves ZERO other icons.
 * - Hovering over an occupied app shifts ONLY the minimal contiguous run toward
 *   the nearest empty slot (both directions), matching `reorderIosApps` 1:1.
 */
export function createFreePlacementStrategy(items: readonly string[]): SortingStrategy {
	const occupiedIndices = new Set<number>();
	for (let i = 0; i < items.length; i += 1) {
		const id = items[i];
		if (id && !id.startsWith('empty-')) {
			occupiedIndices.add(i);
		}
	}

	return ({ rects, activeIndex, overIndex, index }) => {
		if (overIndex === -1 || activeIndex === overIndex) {
			return null;
		}
		const overId = items[overIndex];
		if (!overId || overId.startsWith('empty-')) {
			return null;
		}

		const shift = computeOccupiedShift(
			occupiedIndices,
			overIndex,
			0,
			items.length,
			activeIndex === -1 ? null : activeIndex
		);
		if (!shift) return null;

		const targetIndex = shift.moves.get(index);
		if (targetIndex === undefined) return null;

		const currentRect = rects[index];
		const targetRect = rects[targetIndex];
		if (!currentRect || !targetRect) return null;

		return {
			x: targetRect.left - currentRect.left,
			y: targetRect.top - currentRect.top,
			scaleX: 1,
			scaleY: 1,
		};
	};
}

export const createPageAwareCollisionDetection = (
	validPageIds: string[],
	dockItemIds: string[],
	getActivePageOffsetX?: () => number
): CollisionDetection => {
	const validPageSet = new Set(validPageIds);
	const allValidSet = new Set([...validPageIds, ...dockItemIds]);
	return args => {
		const { droppableContainers, droppableRects, ...rest } = args;
		const filteredContainers = droppableContainers.filter(container =>
			allValidSet.has(container.id as string)
		);

		// Read live untransformed slot rects (parent grid cell) for the active page so
		// edit-mode padding shifts and Page 2 slides resolve immediately without sortable
		// transform feedback loops; Dock items keep dnd-kit's untransformed droppableRects.
		const pageOffsetX = getActivePageOffsetX ? getActivePageOffsetX() : 0;
		const liveRects = new Map(droppableRects);
		for (const container of filteredContainers) {
			if (!validPageSet.has(container.id as string)) continue;
			const node = container.node.current;
			if (!node) continue;
			const slotEl = node.parentElement ?? node;
			const rect = slotEl.getBoundingClientRect();
			liveRects.set(container.id, {
				width: rect.width,
				height: rect.height,
				top: rect.top,
				bottom: rect.bottom,
				left: rect.left - pageOffsetX,
				right: rect.right - pageOffsetX,
			});
		}

		const pointerCollisions = pointerWithin({
			...rest,
			droppableContainers: filteredContainers,
			droppableRects: liveRects,
		});
		if (pointerCollisions.length) return pointerCollisions;

		return closestCenter({
			...rest,
			droppableContainers: filteredContainers,
			droppableRects: liveRects,
		});
	};
};
