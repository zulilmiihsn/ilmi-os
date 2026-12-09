'use client';

import { useCallback, useRef } from 'react';
import { triggerHaptic } from '@/utils/haptic';

export interface EdgeSwipeMetrics {
	startX: number;
	dx: number;
	dy: number;
	elapsedMs: number;
	edgePx?: number;
	minDistancePx?: number;
}

export function shouldCommitEdgeSwipeBack({
	startX,
	dx,
	dy,
	elapsedMs,
	edgePx = 28,
	minDistancePx = 64,
}: EdgeSwipeMetrics): boolean {
	if (startX > edgePx) return false;
	if (dx <= 0) return false;
	if (dx <= Math.abs(dy) * 1.35) return false;
	const velocity = dx / Math.max(1, elapsedMs);
	return dx >= minDistancePx || (dx >= 36 && velocity >= 0.42);
}

interface UseEdgeSwipeBackOptions {
	enabled: boolean;
	onBack: () => void;
	edgePx?: number;
}

export function useEdgeSwipeBack({ enabled, onBack, edgePx = 28 }: UseEdgeSwipeBackOptions) {
	const startRef = useRef<{ x: number; y: number; time: number } | null>(null);

	const onTouchStart = useCallback(
		(e: React.TouchEvent) => {
			if (!enabled || e.touches.length !== 1) {
				startRef.current = null;
				return;
			}
			const touch = e.touches[0];
			if (!touch || touch.clientX > edgePx) {
				startRef.current = null;
				return;
			}
			startRef.current = { x: touch.clientX, y: touch.clientY, time: Date.now() };
		},
		[enabled, edgePx]
	);

	const onTouchMove = useCallback((e: React.TouchEvent) => {
		const start = startRef.current;
		const touch = e.touches[0];
		if (!start || !touch) return;
		const dx = touch.clientX - start.x;
		const dy = touch.clientY - start.y;
		// Cancel immediately if user starts scrolling vertically or dragging left.
		if (Math.abs(dy) > 18 && Math.abs(dy) > Math.abs(dx)) {
			startRef.current = null;
		} else if (dx < -10) {
			startRef.current = null;
		}
	}, []);

	const onTouchEnd = useCallback(
		(e: React.TouchEvent) => {
			const start = startRef.current;
			startRef.current = null;
			if (!enabled || !start) return;
			const touch = e.changedTouches[0];
			if (!touch) return;
			const committed = shouldCommitEdgeSwipeBack({
				startX: start.x,
				dx: touch.clientX - start.x,
				dy: touch.clientY - start.y,
				elapsedMs: Date.now() - start.time,
				edgePx,
			});
			if (committed) {
				triggerHaptic('light');
				onBack();
			}
		},
		[enabled, edgePx, onBack]
	);

	const onTouchCancel = useCallback(() => {
		startRef.current = null;
	}, []);

	return { onTouchStart, onTouchMove, onTouchEnd, onTouchCancel };
}
