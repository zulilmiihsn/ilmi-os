'use client';

import { memo } from 'react';
import Image from 'next/image';
import StatusBar from '../StatusBar';
import { isImageWallpaper } from '@/stores/settings';

interface HomeScreenHeaderProps {
	wallpaper: string;
	isAppOpen: boolean;
	isEditing: boolean;
	onExitEditing: () => void;
	onOpenNotificationCenter: () => void;
	onOpenControlCenter: () => void;
}

function HomeScreenHeader({
	wallpaper,
	isAppOpen,
	isEditing,
	onExitEditing,
	onOpenNotificationCenter,
	onOpenControlCenter,
}: HomeScreenHeaderProps) {
	return (
		<>
			{/* Static full-bleed wallpaper so Dock & pagination glass never re-blur during page swipes */}
			<div key={wallpaper} className="wallpaper absolute inset-0 z-0 pointer-events-none">
				{isImageWallpaper(wallpaper) ? (
					<Image
						src={wallpaper}
						alt="Wallpaper"
						fill
						className="object-cover"
						priority
						unoptimized
					/>
				) : (
					<div className="w-full h-full" style={{ background: wallpaper }}></div>
				)}
			</div>

			{!isAppOpen && (
				<StatusBar
					backgroundColor="transparent"
					textColor="white"
					onOpenNotificationCenter={onOpenNotificationCenter}
					onOpenControlCenter={onOpenControlCenter}
				/>
			)}

			{isEditing && !isAppOpen && (
				<button
					type="button"
					onClick={e => {
						e.stopPropagation();
						onExitEditing();
					}}
					onTouchStart={e => e.stopPropagation()}
					onPointerDown={e => e.stopPropagation()}
					aria-label="Done editing home screen"
					className="ios-glass-wallpaper absolute top-[calc(env(safe-area-inset-top,0px)+3rem)] right-4 z-40 px-4 py-1.5 rounded-full text-white text-sm font-semibold active:scale-95 transition-transform focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-white/80 animate-in fade-in zoom-in-95 duration-200"
				>
					Done
				</button>
			)}
		</>
	);
}

export default memo(HomeScreenHeader);
