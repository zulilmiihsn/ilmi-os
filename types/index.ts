export type Platform = 'ios' | 'macos';
export type SupportedPlatform = Platform | 'both';

/** Registry of real, implemented app components. Placeholder apps use 'placeholder'. */
export type AppComponentName =
	| 'Calculator'
	| 'Notes'
	| 'Finder'
	| 'Files'
	| 'Terminal'
	| 'Settings'
	| 'Photos'
	| 'Clock'
	| 'Camera'
	| 'Calendar'
	| 'Mail'
	| 'Maps'
	| 'Messages'
	| 'Music'
	| 'Phone'
	| 'Safari'
	| 'Weather'
	| 'Reminders'
	| 'TextEdit'
	| 'ActivityMonitor'
	| 'Contacts'
	| 'VoiceMemos'
	| 'Compass'
	| 'Flappy'
	| 'placeholder';

export interface DeviceInfo {
	platform: Platform;
	isMobile: boolean;
	isTablet: boolean;
	isDesktop: boolean;
	screenWidth: number;
	screenHeight: number;
	hasTouch: boolean;
}

export interface WindowState {
	id: string;
	title: string;
	appId: string;
	x: number;
	y: number;
	width: number;
	height: number;
	isMaximized: boolean;
	isMinimized: boolean;
	zIndex: number;
	isFocused: boolean;
	originRect?: {
		x: number;
		y: number;
		width: number;
		height: number;
	};
}

export interface AppMetadata {
	id: string;
	name: string;
	macosName?: string;
	icon: string;
	component: AppComponentName;
	platform: SupportedPlatform;
	showInDock?: boolean;
	showOnDesktop?: boolean;
	defaultSize?: { width: number; height: number };
}

export function getAppDisplayName(app: AppMetadata, platform: Platform): string {
	return platform === 'macos' && app.macosName ? app.macosName : app.name;
}

export function isIosApp(app: AppMetadata): boolean {
	return app.platform === 'ios' || app.platform === 'both';
}

export function isMacosApp(app: AppMetadata): boolean {
	return app.platform === 'macos' || app.platform === 'both';
}
