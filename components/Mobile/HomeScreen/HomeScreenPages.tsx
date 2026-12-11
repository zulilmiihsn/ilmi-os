'use client';

import { memo, useMemo, type HTMLAttributes } from 'react';
import { useDndContext } from '@dnd-kit/core';
import { SortableContext } from '@dnd-kit/sortable';
import type { AppMetadata } from '@/types';
import { DRAG } from '@/constants';
import AppIcon from '../AppIcon';
import Widget from '../Widget';
import SortableAppIcon from './SortableAppIcon';
import { createFreePlacementStrategy } from './homeScreenLayout';

function HomeScreenGrid({
	isEditing,
	...props
}: HTMLAttributes<HTMLDivElement> & { isEditing: boolean }) {
	const { measureDroppableContainers } = useDndContext();
	return (
		<div
			{...props}
			className={`absolute inset-0 pb-32 overflow-hidden transition-[padding-top] duration-300 ease-out ${
				isEditing
					? 'pt-[calc(env(safe-area-inset-top,0px)+6rem)]'
					: 'pt-[calc(env(safe-area-inset-top,0px)+3rem)]'
			}`}
			onTransitionEnd={event => {
				if (
					event.target === event.currentTarget.firstElementChild &&
					event.propertyName === 'transform'
				) {
					const sliderEl = event.target as HTMLElement;
					sliderEl.style.willChange = '';
					if (isEditing) {
						measureDroppableContainers([]);
					}
				} else if (
					isEditing &&
					event.target === event.currentTarget &&
					event.propertyName === 'padding-top'
				) {
					measureDroppableContainers([]);
				}
			}}
		/>
	);
}

interface HomeScreenPagesProps {
	isEditing: boolean;
	currentPage: number;
	page0Items: string[];
	page1Items: string[];
	appsMap: Map<string, AppMetadata>;
	sliderRef?: React.RefObject<HTMLDivElement>;
	onAppClick: (appId: string) => void;
	onEmptyPressStart: (e: React.PointerEvent) => void;
	onEmptyPressMove: (e: React.PointerEvent) => void;
	onEmptyPressEnd: () => void;
}

const NOOP = () => {};

function HomeScreenPages({
	isEditing,
	currentPage,
	page0Items,
	page1Items,
	appsMap,
	sliderRef,
	onAppClick,
	onEmptyPressStart,
	onEmptyPressMove,
	onEmptyPressEnd,
}: HomeScreenPagesProps) {
	const page0Strategy = useMemo(() => createFreePlacementStrategy(page0Items), [page0Items]);
	const page1Strategy = useMemo(() => createFreePlacementStrategy(page1Items), [page1Items]);

	const renderGridItem = (id: string) => {
		const isApp = !id.startsWith('empty-');
		if (isApp) {
			const app = appsMap.get(id);
			if (!app) return null;
			return (
				<SortableAppIcon key={id} id={id} app={app} onClick={onAppClick} isEditing={isEditing} />
			);
		}
		// ENABLE empty slots as drop targets (remove disabled=true).
		// They are not draggable because we don't attach listeners in SortableAppIcon if isEmpty=true.
		return (
			<SortableAppIcon
				key={id}
				id={id}
				app={{ id, name: '', icon: '', platform: 'ios', component: 'placeholder' }}
				onClick={NOOP}
				isEmpty={true}
			/>
		);
	};

	return (
		<HomeScreenGrid
			isEditing={isEditing}
			onPointerDown={onEmptyPressStart}
			onPointerMove={onEmptyPressMove}
			onPointerUp={onEmptyPressEnd}
			onPointerCancel={onEmptyPressEnd}
		>
			<div
				ref={sliderRef}
				className="flex h-full w-[200vw]"
				style={{
					transform: `translate3d(-${currentPage * 50}%, 0, 0)`,
					transition: 'transform 0.34s cubic-bezier(0.22, 1, 0.36, 1)',
				}}
			>
				{/* Page 0 */}
				<div className="ios-app-grid-page w-screen h-full px-4">
					<SortableContext items={page0Items} strategy={page0Strategy}>
						<div className="grid grid-cols-4 gap-5">
							<div className="col-span-2 row-span-2 pointer-events-none">
								<Widget type="battery" />
							</div>
							{page0Items.map(id => (
								<div key={id} className="w-full aspect-square">
									{renderGridItem(id)}
								</div>
							))}
						</div>
					</SortableContext>
				</div>

				{/* Page 1 */}
				<div className="ios-app-grid-page w-screen h-full px-4">
					<SortableContext items={page1Items} strategy={page1Strategy}>
						<div className="grid grid-cols-4 gap-5">
							{page1Items.map(id => (
								<div key={id} className="w-full aspect-square">
									{renderGridItem(id)}
								</div>
							))}
						</div>
					</SortableContext>
				</div>
			</div>
		</HomeScreenGrid>
	);
}

export default memo(HomeScreenPages);

export function DragOverlayAppIcon({ app }: { app: AppMetadata }) {
	return (
		<div
			className="w-16 h-16 pointer-events-none"
			style={{
				transform: `scale(${DRAG.SCALE_ON_DRAG})`,
				filter: 'drop-shadow(0 12px 16px rgba(0, 0, 0, 0.35))',
			}}
		>
			{/* Pass isDragging=false to AppIcon so it renders fully opaque without the 'ios-dragging' styles that might reduce opacity.
			    The opacity/ghosting of the *original* item is handled by SortableAppIcon.
				The *dragged* copy (overlay) should be clear and solid. */}
			<AppIcon app={app} isDragging={false} />
		</div>
	);
}
