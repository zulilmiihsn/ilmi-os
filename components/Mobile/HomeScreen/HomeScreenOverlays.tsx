'use client';

import { memo, type ComponentType } from 'react';
import type { AppMetadata } from '@/types';
import HomeScreenAppContainer from './HomeScreenAppContainer';
import IosAppSwitcher from './IosAppSwitcher';
import NotificationCenter from '../NotificationCenter/NotificationCenter';
import MobileControlCenter from '../ControlCenter/MobileControlCenter';
import NotificationBanner from '../NotificationBanner';

interface HomeScreenOverlaysProps {
	Component: ComponentType | null;
	appName: string | undefined;
	appContainerRef: React.RefObject<HTMLDivElement>;
	isOpening: boolean;
	currentApp: string | null;
	appToOpen: string | null;
	appOpenOrigin: { x: number; y: number; width: number; height: number } | null;
	statusBarColors: { backgroundColor: string; textColor: string };
	notificationCenterRef: React.RefObject<HTMLDivElement>;
	controlCenterRef: React.RefObject<HTMLDivElement>;
	isNotificationCenterOpen: boolean;
	isControlCenterOpen: boolean;
	isAppSwitcherOpen: boolean;
	switcherApps: AppMetadata[];
	activeSwitcherAppId: string | null;
	onSelectSwitcherApp: (appId: string) => void;
	onQuitSwitcherApp: (appId: string) => void;
	onQuitAllSwitcherApps: () => void;
	onCloseAppSwitcher: () => void;
	onCloseNotificationCenter: () => void;
	onCloseControlCenter: () => void;
	onTouchStart: (e: React.TouchEvent) => void;
	onTouchMove: (e: React.TouchEvent) => void;
	onTouchEnd: (e: React.TouchEvent) => void;
	onTouchCancel: () => void;
	onBottomPointerDown: (e: React.PointerEvent) => void;
	onBottomPointerMove: (e: React.PointerEvent) => void;
	onBottomPointerUp: (e: React.PointerEvent) => void;
	onBottomPointerCancel: (e: React.PointerEvent) => void;
	onCloseApp: () => void;
	onOpenNotificationCenter: () => void;
	onOpenControlCenter: () => void;
	onOpenApp: (appId: string) => void;
}

function HomeScreenOverlays({
	Component,
	appName,
	appContainerRef,
	isOpening,
	currentApp,
	appToOpen,
	appOpenOrigin,
	statusBarColors,
	notificationCenterRef,
	controlCenterRef,
	isNotificationCenterOpen,
	isControlCenterOpen,
	isAppSwitcherOpen,
	switcherApps,
	activeSwitcherAppId,
	onSelectSwitcherApp,
	onQuitSwitcherApp,
	onQuitAllSwitcherApps,
	onCloseAppSwitcher,
	onCloseNotificationCenter,
	onCloseControlCenter,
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
	onOpenApp,
}: HomeScreenOverlaysProps) {
	return (
		<>
			<HomeScreenAppContainer
				Component={Component}
				appName={appName}
				appContainerRef={appContainerRef}
				isOpening={isOpening}
				currentApp={currentApp}
				appToOpen={appToOpen}
				appOpenOrigin={appOpenOrigin}
				statusBarColors={statusBarColors}
				onTouchStart={onTouchStart}
				onTouchMove={onTouchMove}
				onTouchEnd={onTouchEnd}
				onTouchCancel={onTouchCancel}
				onBottomPointerDown={onBottomPointerDown}
				onBottomPointerMove={onBottomPointerMove}
				onBottomPointerUp={onBottomPointerUp}
				onBottomPointerCancel={onBottomPointerCancel}
				onCloseApp={onCloseApp}
				onOpenNotificationCenter={onOpenNotificationCenter}
				onOpenControlCenter={onOpenControlCenter}
			/>

			{/* iOS Multitasking App Switcher */}
			<IosAppSwitcher
				isOpen={isAppSwitcherOpen}
				apps={switcherApps}
				activeAppId={activeSwitcherAppId}
				onSelectApp={onSelectSwitcherApp}
				onQuitApp={onQuitSwitcherApp}
				onQuitAll={onQuitAllSwitcherApps}
				onClose={onCloseAppSwitcher}
			/>

			{/* iOS Notification Center / Cover Sheet Overlay */}
			<NotificationCenter
				ref={notificationCenterRef}
				isOpen={isNotificationCenterOpen}
				onClose={onCloseNotificationCenter}
				onOpenApp={onOpenApp}
			/>

			{/* iOS Mobile Control Center Overlay */}
			<MobileControlCenter
				ref={controlCenterRef}
				isOpen={isControlCenterOpen}
				onClose={onCloseControlCenter}
				onOpenApp={onOpenApp}
			/>

			{/* Live iOS Notification Banner */}
			<NotificationBanner onOpenApp={onOpenApp} />
		</>
	);
}

export default memo(HomeScreenOverlays);
