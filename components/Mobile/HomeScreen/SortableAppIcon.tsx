'use client';

import React, { memo, useCallback } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import AppIcon from '../AppIcon';
import type { AppMetadata } from '../../../types';

interface SortableAppIconProps {
	app: AppMetadata;
	id: string;
	onClick: (appId: string) => void;
	disabled?: boolean;
	isEmpty?: boolean;
	isDock?: boolean;
	className?: string;
	/** iOS-style edit mode: icon jiggles to signal it can be rearranged. */
	isEditing?: boolean;
}

/** Cheap stable hash so jiggle phase varies per icon without extra props. */
function hashId(id: string): number {
	let hash = 0;
	for (let i = 0; i < id.length; i++) {
		hash = (hash * 31 + id.charCodeAt(i)) | 0;
	}
	return Math.abs(hash);
}

function SortableAppIcon({
	app,
	id,
	onClick,
	disabled,
	isEmpty,
	isDock,
	className,
	isEditing,
}: SortableAppIconProps) {
	const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
		id,
		disabled,
	});

	const handleClick = useCallback(() => {
		if (!isDragging) onClick(app.id);
	}, [isDragging, onClick, app.id]);

	const jiggling = isEditing && !isEmpty && !isDragging;
	const style: React.CSSProperties = {
		transform: CSS.Transform.toString(transform),
		// Springy settle when icons swap places around the dragged item.
		transition: transition || 'transform 260ms cubic-bezier(0.34, 1.35, 0.64, 1)',
		opacity: isDragging ? 0 : 1,
		zIndex: isDragging ? 0 : 'auto',
		touchAction: 'none',
		willChange: transform ? 'transform' : 'auto',
	};

	return (
		<div
			ref={setNodeRef}
			style={style}
			{...(isEmpty ? {} : attributes)}
			aria-label={isEmpty ? undefined : app.name}
			{...(isEmpty ? {} : listeners)}
			className={`relative ${isEmpty ? '' : 'cursor-grab'} ${className || 'w-full h-full'}`}
		>
			{/* Jiggle must not override the sortable node's translation: CSS
			    keyframe transforms take precedence over its inline transform. */}
			{!isEmpty && (
				<div
					className={`w-full h-full ${jiggling ? (hashId(id) % 2 === 0 ? 'ios-jiggle' : 'ios-jiggle-reverse') : ''}`}
					style={{ animationDelay: jiggling ? `${hashId(id) % 200}ms` : undefined }}
				>
					<AppIcon app={app} isDock={isDock} onClick={handleClick} />
				</div>
			)}
		</div>
	);
}

// Custom comparison - only re-render if important props change
export default memo(SortableAppIcon, (prevProps, nextProps) => {
	// For empty slots, only check id
	if (prevProps.isEmpty && nextProps.isEmpty) {
		return prevProps.id === nextProps.id;
	}

	// For app icons, check id, app.id, isEmpty, isDock, disabled, isEditing, onClick
	return (
		prevProps.id === nextProps.id &&
		prevProps.app.id === nextProps.app.id &&
		prevProps.isEmpty === nextProps.isEmpty &&
		prevProps.isDock === nextProps.isDock &&
		prevProps.disabled === nextProps.disabled &&
		prevProps.isEditing === nextProps.isEditing &&
		prevProps.onClick === nextProps.onClick
	);
});
