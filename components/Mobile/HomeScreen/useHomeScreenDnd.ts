'use client';

import { useState, useMemo, useRef, useCallback } from 'react';
import {
	KeyboardSensor,
	useSensor,
	useSensors,
	TouchSensor,
	MouseSensor,
	type DragStartEvent,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { useDragHandlers } from './useDragHandlers';
import { createPageAwareCollisionDetection } from './homeScreenLayout';

interface UseHomeScreenDndProps {
	iosAppPositions: Record<string, number>;
	page0Items: string[];
	page1Items: string[];
	dockItemIds: string[];
	currentPage: number;
	isEditing: boolean;
	sliderRef?: React.RefObject<HTMLDivElement>;
	reorderIosApps: (fromIndex: number, toIndex: number) => void;
	setIsEditing: (editing: boolean) => void;
}

export function useHomeScreenDnd({
	iosAppPositions,
	page0Items,
	page1Items,
	dockItemIds,
	currentPage,
	isEditing,
	sliderRef,
	reorderIosApps,
	setIsEditing,
}: UseHomeScreenDndProps) {
	const [activeId, setActiveId] = useState<string | null>(null);
	const isDragging = activeId !== null;
	// Synchronous mirror of drag activity. React state updates async, so a
	// touchend arriving right after drop could otherwise read a stale
	// isDragging=false and misfire a page swipe.
	const dragActiveRef = useRef(false);

	// Authentic iOS behavior: outside edit mode require a deliberate 550ms
	// stationary hold (< 6px drift) so taps and page swipes never trigger
	// jiggle mode; once in edit mode, dragging icons is immediate.
	const sensors = useSensors(
		useSensor(MouseSensor, {
			activationConstraint: isEditing ? { distance: 6 } : { delay: 550, tolerance: 6 },
		}),
		useSensor(TouchSensor, {
			activationConstraint: isEditing ? { delay: 80, tolerance: 8 } : { delay: 550, tolerance: 6 },
		}),
		useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
	);

	const {
		handleDragStart: handleDragStartInner,
		handleDragOver,
		handleDragEnd: handleDragEndInner,
		handleDragCancel: handleDragCancelInner,
	} = useDragHandlers({
		iosAppPositions,
		page0Items,
		page1Items,
		dockItemIds,
		setActiveId,
		reorderIosApps,
	});

	const handleDragStart = useCallback(
		(event: DragStartEvent) => {
			dragActiveRef.current = true;
			setIsEditing(true);
			handleDragStartInner(event);
		},
		[handleDragStartInner, setIsEditing]
	);

	const handleDragEnd = useCallback(
		(event: Parameters<typeof handleDragEndInner>[0]) => {
			dragActiveRef.current = false;
			handleDragEndInner(event);
		},
		[handleDragEndInner]
	);

	const handleDragCancel = useCallback(() => {
		dragActiveRef.current = false;
		handleDragCancelInner();
	}, [handleDragCancelInner]);

	const pageAwareCollisionDetection = useMemo(
		() =>
			createPageAwareCollisionDetection(
				currentPage === 0 ? page0Items : page1Items,
				dockItemIds,
				() => {
					const pageEl = sliderRef?.current?.children[currentPage] as HTMLElement | undefined;
					return pageEl ? pageEl.getBoundingClientRect().left : 0;
				}
			),
		[page0Items, page1Items, dockItemIds, currentPage, sliderRef]
	);

	return {
		activeId,
		isDragging,
		dragActiveRef,
		sensors,
		pageAwareCollisionDetection,
		handleDragStart,
		handleDragOver,
		handleDragEnd,
		handleDragCancel,
	};
}
