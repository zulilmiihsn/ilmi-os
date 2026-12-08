'use client';

import { memo, ComponentType } from 'react';
import StatusBar from '../StatusBar';
import { useIsDarkStatusBarOverride } from '@/utils/hooks/useDarkStatusBar';

interface StatusBarColors {
	backgroundColor: string;
	textColor: string;
}

interface AppOrigin {
	x: number;
	y: number;
	width: number;
	height: number;
}

interface HomeScreenAppContainerProps {
	Component: ComponentType | null;
	appName?: string;
	appContainerRef: React.RefObject<HTMLDivElement>;
	isOpening: boolean;
	currentApp: string | null;
	appToOpen: string | null;
	appOpenOrigin: AppOrigin | null;
	statusBarColors: StatusBarColors;
	onTouchStart: (e: React.TouchEvent) => void;
	onTouchMove: (e: React.TouchEvent) => void;
	onTouchEnd: (e: React.TouchEvent) => void;
	onTouchCancel?: () => void;
	onBottomPointerDown?: (e: React.PointerEvent) => void;
	onBottomPointerMove?: (e: React.PointerEvent) => void;
	onBottomPointerUp?: (e: React.PointerEvent) => void;
	onBottomPointerCancel?: (e: React.PointerEvent) => void;
	onCloseApp?: () => void;
	onOpenNotificationCenter?: () => void;
	onOpenControlCenter?: () => void;
}

function HomeScreenAppContainer({
	Component,
	appName,
	appContainerRef,
	isOpening,
	currentApp,
	appToOpen,
	appOpenOrigin,
	statusBarColors,
	onTouchStart,
	onTouchMove,
	onTouchEnd,
	onTouchCancel,
	onBottomPointerDown,
	onBottomPointerMove,
	onBottomPointerUp,
	onBottomPointerCancel,
	onCloseApp,
	onOpenNotificationCenter,
	onOpenControlCenter,
}: HomeScreenAppContainerProps) {
	const darkStatusBarOverride = useIsDarkStatusBarOverride();

	if (!currentApp && !appToOpen) {
		return null;
	}

	const effectiveStatusBar = darkStatusBarOverride
		? {
				backgroundColor:
					statusBarColors.backgroundColor === 'transparent' ? 'transparent' : '#000000',
				textColor: '#ffffff',
			}
		: statusBarColors;

	const transformOrigin = appOpenOrigin
		? `${appOpenOrigin.x + appOpenOrigin.width / 2}px ${appOpenOrigin.y + appOpenOrigin.height / 2}px`
		: '50% 50%';

	return (
		<div
			key={currentApp || appToOpen || 'app-container'}
			ref={appContainerRef}
			className={`ios-app fixed inset-0 z-50 bg-white dark:bg-black text-black dark:text-white overflow-hidden select-none ${
				isOpening ? 'ios-app-opening' : ''
			}`}
			style={{
				transformOrigin,
			}}
			onTouchStart={onTouchStart}
			onTouchMove={onTouchMove}
			onTouchEnd={onTouchEnd}
			onTouchCancel={onTouchCancel}
		>
			{/* Status Bar inside app - interactive trigger zones */}
			<div className="fixed top-0 left-0 right-0 z-60">
				<StatusBar
					backgroundColor={effectiveStatusBar.backgroundColor}
					textColor={effectiveStatusBar.textColor}
					onOpenNotificationCenter={onOpenNotificationCenter}
					onOpenControlCenter={onOpenControlCenter}
				/>
			</div>

			{/* App Content (full-bleed apps like Weather render edge-to-edge behind translucent status bar) */}
			<div
				className={`w-full h-full relative overflow-hidden ${
					effectiveStatusBar.backgroundColor === 'transparent' ? '' : 'pt-safe-top'
				}`}
			>
				{Component ? (
					<Component />
				) : (
					<div className="p-4 flex items-center justify-center h-full text-gray-400">
						<div className="text-center">
							<p className="font-medium">App: {appName ?? currentApp ?? appToOpen}</p>
							<p className="text-sm">Under Development</p>
						</div>
					</div>
				)}
			</div>

			{/* iOS Bottom Bar Indicator - floating on top of all child content with pointer capture */}
			<button
				type="button"
				className="ios-bottom-bar fixed bottom-0 left-0 right-0 z-70 flex items-end justify-center cursor-pointer touch-none select-none bg-transparent border-0 p-0 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue"
				style={{
					height: '26px',
					paddingBottom: 'max(env(safe-area-inset-bottom), 6px)',
				}}
				aria-label="Close app and return to home screen"
				onPointerDown={isOpening ? undefined : onBottomPointerDown}
				onPointerMove={onBottomPointerMove}
				onPointerUp={onBottomPointerUp}
				onPointerCancel={onBottomPointerCancel}
				onClick={isOpening ? undefined : onCloseApp}
			>
				<span
					aria-hidden="true"
					className={`ios-bottom-bar-handle w-[134px] h-[5px] rounded-full transition-colors duration-300 pointer-events-none ${
						effectiveStatusBar.textColor === '#ffffff'
							? 'bg-white/60'
							: 'bg-black/35 dark:bg-white/60'
					}`}
				/>
			</button>
		</div>
	);
}

export default memo(HomeScreenAppContainer);
