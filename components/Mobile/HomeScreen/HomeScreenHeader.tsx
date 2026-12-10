'use client';

import { memo } from 'react';
import Image from 'next/image';
import StatusBar from '../StatusBar';
import { isImageWallpaper } from '@/stores/settings';

interface HomeScreenHeaderProps {
	wallpaper: string;
	wallpaperRef?: React.RefObject<HTMLDivElement>;
	currentPage?: number;
	isAppOpen: boolean;
	isEditing: boolean;
	onExitEditing: () => void;
	onOpenNotificationCenter: () => void;
	onOpenControlCenter: () => void;
}

function HomeScreenHeader({
	wallpaper,
	wallpaperRef,
	currentPage = 0,
	isAppOpen,
	isEditing,
	onExitEditing,
	onOpenNotificationCenter,
	onOpenControlCenter,
}: HomeScreenHeaderProps) {
	return (
		<>
			{/* Wallpaper with live 1:1 iOS page parallax (oversized 24px on all edges to prevent bleed) */}
			<div
				key={wallpaper}
				ref={wallpaperRef}
				className="wallpaper absolute -inset-6 z-0 pointer-events-none transition-transform duration-[440ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
				style={{
					transform: `translate3d(${currentPage === 0 ? '0px' : '-12px'}, 0, 0)`,
				}}
			>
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
