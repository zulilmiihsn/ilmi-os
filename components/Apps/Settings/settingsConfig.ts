import {
	Battery,
	Bell,
	Bluetooth,
	Images,
	Info,
	Moon,
	Server,
	SunMoon,
	Wifi,
	type LucideIcon,
} from 'lucide-react';

export type SettingsPane =
	| 'root'
	| 'account'
	| 'general'
	| 'display'
	| 'wallpaper'
	| 'notifications'
	| 'focus'
	| 'wifi'
	| 'bluetooth'
	| 'battery'
	| 'storage'
	| 'about';

export interface WallpaperPreset {
	src: string;
	label: string;
	iosOnly?: boolean;
}

export interface SidebarCategory {
	id: SettingsPane;
	label: string;
	icon: LucideIcon;
	badgeColor: string;
	group: number;
	keywords: string[];
	trailing?: string;
}

export interface MobileSearchEntry {
	id: SettingsPane;
	label: string;
	subtitle: string;
	iconClass: string;
	iconColor: string;
	value?: string;
	keywords: string[];
}

export const WALLPAPERS: WallpaperPreset[] = [
	{ src: '/media/macos-tahoe.webp', label: 'Tahoe Inspired' },
	{ src: '/media/macos-sequoia.webp', label: 'Sequoia Inspired' },
	{ src: '/media/macos-sonoma.webp', label: 'Sonoma Inspired' },
	{ src: '/media/ios-26-1.webp', label: 'iOS 26 1', iosOnly: true },
	{ src: '/media/ios-26-2.webp', label: 'iOS 26 2', iosOnly: true },
	{ src: '/media/ios-26-3.webp', label: 'iOS 26 3', iosOnly: true },
	{ src: '/media/ios-26-4.webp', label: 'iOS 26 4', iosOnly: true },
	{ src: '/media/ios-26-dusk.webp', label: 'iOS 26 Dusk', iosOnly: true },
	{ src: '/media/ios-26-halo.webp', label: 'iOS 26 Halo', iosOnly: true },
	{ src: '/media/ios-26-shadow.webp', label: 'iOS 26 Shadow', iosOnly: true },
	{ src: 'linear-gradient(to right, #ff7e5f, #feb47b)', label: 'Sunset' },
	{ src: 'linear-gradient(to right, #4facfe, #00f2fe)', label: 'Ocean' },
	{ src: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', label: 'Plum' },
	{ src: 'linear-gradient(to top, #30cfd0 0%, #330867 100%)', label: 'Aurora' },
];

export const MOBILE_PANE_TITLES: Record<SettingsPane, string> = {
	root: 'Settings',
	account: 'Apple Account',
	general: 'General',
	display: 'Display & Brightness',
	wallpaper: 'Wallpaper',
	notifications: 'Notifications',
	focus: 'Focus',
	wifi: 'Wi-Fi',
	bluetooth: 'Bluetooth',
	battery: 'Battery',
	storage: 'Storage',
	about: 'About',
};

export const DESKTOP_PANE_TITLES: Record<SettingsPane, string> = {
	root: 'Appearance',
	account: 'Apple Account',
	general: 'General',
	display: 'Display & Brightness',
	wallpaper: 'Wallpaper',
	notifications: 'Notifications',
	focus: 'Focus',
	wifi: 'Wi-Fi',
	bluetooth: 'Bluetooth',
	battery: 'Battery',
	storage: 'Storage',
	about: 'About',
};

export interface SettingsNavStatus {
	userName: string;
	darkMode: boolean;
	wifi: boolean;
	bluetooth: boolean;
	lowPowerMode: boolean;
	notificationsEnabled: boolean;
	notificationsCount: number;
	notificationsSummary: string;
	focusMode: boolean;
	activeFocus: string | null;
	focusSummary: string;
	currentWallpaperLabel: string;
	storageSummary: string;
}

export function buildMobileSearchEntries(status: SettingsNavStatus): MobileSearchEntry[] {
	return [
		{
			id: 'account',
			label: status.userName,
			subtitle: 'Apple Account, iCloud+ & Passcode',
			iconClass: 'info-circle',
			iconColor: 'bg-ios-blue',
			keywords: ['apple account', 'icloud', 'passcode', 'profile', 'avatar', 'handle', 'recovery'],
		},
		{
			id: 'wifi',
			label: 'Wi-Fi',
			subtitle: 'Network & connectivity',
			iconClass: 'wifi',
			iconColor: 'bg-ios-blue',
			value: status.wifi ? 'iLmi Network' : 'Off',
			keywords: ['network', 'internet', 'wireless', 'connectivity'],
		},
		{
			id: 'bluetooth',
			label: 'Bluetooth',
			subtitle: 'Wireless devices & AirDrop',
			iconClass: 'bluetooth',
			iconColor: 'bg-ios-blue',
			value: status.bluetooth ? 'On' : 'Off',
			keywords: ['airdrop', 'wireless', 'devices', 'connectivity'],
		},
		{
			id: 'notifications',
			label: 'Notifications',
			subtitle: 'Alerts, banners & test delivery',
			iconClass: 'bell',
			iconColor: 'bg-ios-red',
			value: status.notificationsSummary,
			keywords: ['alerts', 'banners', 'delivery', 'notification center'],
		},
		{
			id: 'focus',
			label: 'Focus',
			subtitle: 'Do Not Disturb, Work, Personal, Sleep',
			iconClass: 'moon',
			iconColor: 'bg-ios-indigo',
			value: status.focusSummary,
			keywords: ['do not disturb', 'dnd', 'work', 'personal', 'sleep'],
		},
		{
			id: 'general',
			label: 'General',
			subtitle: 'About, Software Update, Storage & Reset',
			iconClass: 'gear',
			iconColor: 'bg-[#8e8e93]',
			keywords: ['about', 'software update', 'version', 'backup', 'reset', 'time machine'],
		},
		{
			id: 'display',
			label: 'Display & Brightness',
			subtitle: 'Appearance, Dark Mode, Brightness & Liquid Glass',
			iconClass: 'sun',
			iconColor: 'bg-ios-blue',
			value: status.darkMode ? 'Dark' : 'Light',
			keywords: [
				'appearance',
				'dark mode',
				'light mode',
				'theme',
				'brightness',
				'liquid glass',
				'glass tint',
				'clear',
				'tinted',
			],
		},
		{
			id: 'wallpaper',
			label: 'Wallpaper',
			subtitle: 'Choose a New Wallpaper & built-in gallery',
			iconClass: 'images',
			iconColor: 'bg-[#30b0c7]',
			value: status.currentWallpaperLabel,
			keywords: [
				'background',
				'big sur',
				'dark stream',
				'sunset',
				'ocean',
				'plum',
				'aurora',
				'custom',
			],
		},
		{
			id: 'battery',
			label: 'Battery',
			subtitle: 'Battery level & Low Power Mode',
			iconClass: 'battery',
			iconColor: 'bg-ios-green',
			value: status.lowPowerMode ? 'Low Power' : undefined,
			keywords: ['power', 'energy', 'charging', 'low power mode'],
		},
		{
			id: 'storage',
			label: 'Storage',
			subtitle: 'General · Local storage breakdown & photos',
			iconClass: 'server',
			iconColor: 'bg-[#636366]',
			value: status.storageSummary,
			keywords: ['files', 'photos', 'notes', 'disk', 'space', 'clear photos', 'backup'],
		},
	];
}

export function buildSidebarCategories(status: SettingsNavStatus): SidebarCategory[] {
	return [
		{
			id: 'root',
			label: 'Appearance',
			icon: SunMoon,
			badgeColor: 'bg-[#3a3a3c]',
			group: 0,
			keywords: ['dark mode', 'light mode', 'theme', 'display', 'brightness'],
		},
		{
			id: 'wallpaper',
			label: 'Wallpaper',
			icon: Images,
			badgeColor: 'bg-[#30b0c7]',
			group: 0,
			keywords: [
				'background',
				'big sur',
				'dark stream',
				'sunset',
				'ocean',
				'plum',
				'aurora',
				'custom',
			],
		},
		{
			id: 'notifications',
			label: 'Notifications',
			icon: Bell,
			badgeColor: 'bg-ios-red',
			group: 1,
			keywords: ['alerts', 'banners', 'test notification', 'delivery'],
			trailing:
				status.notificationsEnabled && status.notificationsCount > 0
					? String(status.notificationsCount)
					: undefined,
		},
		{
			id: 'focus',
			label: 'Focus',
			icon: Moon,
			badgeColor: 'bg-ios-indigo',
			group: 1,
			keywords: ['do not disturb', 'work', 'personal', 'sleep', 'dnd'],
			trailing: status.focusMode && status.activeFocus ? status.activeFocus : undefined,
		},
		{
			id: 'wifi',
			label: 'Wi-Fi',
			icon: Wifi,
			badgeColor: 'bg-ios-blue',
			group: 2,
			keywords: ['network', 'internet', 'wireless', 'connectivity'],
			trailing: status.wifi ? 'On' : 'Off',
		},
		{
			id: 'bluetooth',
			label: 'Bluetooth',
			icon: Bluetooth,
			badgeColor: 'bg-ios-blue',
			group: 2,
			keywords: ['airdrop', 'wireless', 'devices', 'connectivity'],
			trailing: status.bluetooth ? 'On' : 'Off',
		},
		{
			id: 'battery',
			label: 'Battery',
			icon: Battery,
			badgeColor: 'bg-ios-green',
			group: 3,
			keywords: ['energy', 'power', 'low power mode'],
			trailing: status.lowPowerMode ? 'Low' : undefined,
		},
		{
			id: 'storage',
			label: 'Storage',
			icon: Server,
			badgeColor: 'bg-[#636366]',
			group: 3,
			keywords: ['files', 'photos', 'notes', 'disk', 'space', 'general'],
		},
		{
			id: 'about',
			label: 'About',
			icon: Info,
			badgeColor: 'bg-ios-gray',
			group: 3,
			keywords: ['general', 'software update', 'version', 'ilmi', 'macos'],
		},
	];
}
