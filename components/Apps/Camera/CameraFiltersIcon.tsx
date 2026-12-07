import React from 'react';

/**
 * Authentic Apple SF Symbol `camera.filters` (three overlapping Venn circles)
 * used in iOS Camera and macOS Photo Booth instead of generic sparkle icons.
 */
export function CameraFiltersIcon({
	size = 16,
	className = '',
}: {
	size?: number;
	className?: string;
}) {
	return (
		<svg
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.75"
			aria-hidden="true"
			className={className}
		>
			<circle cx="12" cy="8.75" r="5.25" />
			<circle cx="8.6" cy="14.75" r="5.25" />
			<circle cx="15.4" cy="14.75" r="5.25" />
		</svg>
	);
}
