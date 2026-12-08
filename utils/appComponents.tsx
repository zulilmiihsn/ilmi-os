/**
 * Centralized app component registry with dynamic code splitting and preloading.
 * Single source of truth shared between Desktop/Window and Mobile/HomeScreen.
 */

import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';
import type { AppComponentName } from '@/types';
import { isValidComponentName } from './componentNames';
import {
	createAppPreloader,
	DESKTOP_IDLE_PRELOAD_ORDER,
	IOS_IDLE_PRELOAD_ORDER,
	type PreloadableAppName,
} from './appPreloader';

export type { AppComponentName };
export { isValidComponentName, DESKTOP_IDLE_PRELOAD_ORDER, IOS_IDLE_PRELOAD_ORDER };

type DynamicAppModule = { default: ComponentType };
type DynamicAppLoader = () => Promise<DynamicAppModule>;

// Clean native-like splash while a dynamic chunk settles
const LoadingComponent = () => <div className="w-full h-full bg-white dark:bg-black" />;

const APP_LOADERS: Readonly<Record<PreloadableAppName, DynamicAppLoader>> = {
	Calculator: () => import('@/components/Apps/Calculator/Calculator'),
	Notes: () => import('@/components/Apps/Notes/Notes'),
	Finder: () => import('@/components/Apps/Finder/Finder'),
	Files: () => import('@/components/Apps/Files/Files'),
	Terminal: () => import('@/components/Apps/Terminal/Terminal'),
	Settings: () => import('@/components/Apps/Settings/Settings'),
	Photos: () => import('@/components/Apps/Photos/Photos'),
	Clock: () => import('@/components/Apps/Clock/Clock'),
	Camera: () => import('@/components/Apps/Camera/Camera'),
	Calendar: () => import('@/components/Apps/Calendar/Calendar'),
	Mail: () => import('@/components/Apps/Mail/Mail'),
	Maps: () => import('@/components/Apps/Maps/Maps'),
	Messages: () => import('@/components/Apps/Messages/Messages'),
	Music: () => import('@/components/Apps/Music/Music'),
	Phone: () => import('@/components/Apps/Phone/Phone'),
	Safari: () => import('@/components/Apps/Safari/Safari'),
	Weather: () => import('@/components/Apps/Weather/Weather'),
	Reminders: () => import('@/components/Apps/Reminders/Reminders'),
	TextEdit: () => import('@/components/Apps/TextEdit/TextEdit'),
	ActivityMonitor: () => import('@/components/Apps/ActivityMonitor/ActivityMonitor'),
	Contacts: () => import('@/components/Apps/Contacts/Contacts'),
	VoiceMemos: () => import('@/components/Apps/VoiceMemos/VoiceMemos'),
	Compass: () => import('@/components/Apps/Compass/Compass'),
	Flappy: () => import('@/components/Apps/Flappy/Flappy'),
};

function createDynamicApp(loader: DynamicAppLoader): ComponentType {
	return dynamic(loader, {
		loading: () => <LoadingComponent />,
		ssr: false,
	});
}

export const APP_COMPONENT_MAP: Record<PreloadableAppName, ComponentType> = {
	Calculator: createDynamicApp(APP_LOADERS.Calculator),
	Notes: createDynamicApp(APP_LOADERS.Notes),
	Finder: createDynamicApp(APP_LOADERS.Finder),
	Files: createDynamicApp(APP_LOADERS.Files),
	Terminal: createDynamicApp(APP_LOADERS.Terminal),
	Settings: createDynamicApp(APP_LOADERS.Settings),
	Photos: createDynamicApp(APP_LOADERS.Photos),
	Clock: createDynamicApp(APP_LOADERS.Clock),
	Camera: createDynamicApp(APP_LOADERS.Camera),
	Calendar: createDynamicApp(APP_LOADERS.Calendar),
	Mail: createDynamicApp(APP_LOADERS.Mail),
	Maps: createDynamicApp(APP_LOADERS.Maps),
	Messages: createDynamicApp(APP_LOADERS.Messages),
	Music: createDynamicApp(APP_LOADERS.Music),
	Phone: createDynamicApp(APP_LOADERS.Phone),
	Safari: createDynamicApp(APP_LOADERS.Safari),
	Weather: createDynamicApp(APP_LOADERS.Weather),
	Reminders: createDynamicApp(APP_LOADERS.Reminders),
	TextEdit: createDynamicApp(APP_LOADERS.TextEdit),
	ActivityMonitor: createDynamicApp(APP_LOADERS.ActivityMonitor),
	Contacts: createDynamicApp(APP_LOADERS.Contacts),
	VoiceMemos: createDynamicApp(APP_LOADERS.VoiceMemos),
	Compass: createDynamicApp(APP_LOADERS.Compass),
	Flappy: createDynamicApp(APP_LOADERS.Flappy),
};

/**
 * Get component by name with dynamic loading.
 * Type-safe: unknown / placeholder names return null instead of crashing.
 */
export function getAppComponent(componentName: AppComponentName | string): ComponentType | null {
	if (!isValidComponentName(componentName)) return null;
	return APP_COMPONENT_MAP[componentName];
}

const appPreloader = createAppPreloader(APP_LOADERS);

export const preloadAppComponent = appPreloader.preload;
export const scheduleIdleAppPreload = appPreloader.scheduleIdlePreload;
