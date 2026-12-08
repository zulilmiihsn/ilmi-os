/**
 * Centralized app component mapping with dynamic imports
 * Prevents duplication between Desktop/Window and Mobile/HomeScreen
 * Uses dynamic imports for code splitting
 */

import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';
import type { AppComponentName } from '../types';
import { isValidComponentName } from './componentNames';

export type { AppComponentName };
export { isValidComponentName };

// Loading component for dynamic imports (Clean native-like splash)
const LoadingComponent = () => <div className="w-full h-full bg-white dark:bg-black" />;

// Dynamic imports for code splitting
const Calculator = dynamic(() => import('../components/Apps/Calculator/Calculator'), {
	loading: () => <LoadingComponent />,
	ssr: false,
});

const Notes = dynamic(() => import('../components/Apps/Notes/Notes'), {
	loading: () => <LoadingComponent />,
	ssr: false,
});

const Finder = dynamic(() => import('../components/Apps/Finder/Finder'), {
	loading: () => <LoadingComponent />,
	ssr: false,
});

const Files = dynamic(() => import('../components/Apps/Files/Files'), {
	loading: () => <LoadingComponent />,
	ssr: false,
});

const Terminal = dynamic(() => import('../components/Apps/Terminal/Terminal'), {
	loading: () => <LoadingComponent />,
	ssr: false,
});

const Settings = dynamic(() => import('../components/Apps/Settings/Settings'), {
	loading: () => <LoadingComponent />,
	ssr: false,
});

const Photos = dynamic(() => import('../components/Apps/Photos/Photos'), {
	loading: () => <LoadingComponent />,
	ssr: false,
});

const Clock = dynamic(() => import('../components/Apps/Clock/Clock'), {
	loading: () => <LoadingComponent />,
	ssr: false,
});

const Camera = dynamic(() => import('../components/Apps/Camera/Camera'), {
	loading: () => <LoadingComponent />,
	ssr: false,
});

const Calendar = dynamic(() => import('../components/Apps/Calendar/Calendar'), {
	loading: () => <LoadingComponent />,
	ssr: false,
});

const Mail = dynamic(() => import('../components/Apps/Mail/Mail'), {
	loading: () => <LoadingComponent />,
	ssr: false,
});

const Maps = dynamic(() => import('../components/Apps/Maps/Maps'), {
	loading: () => <LoadingComponent />,
	ssr: false,
});

const Phone = dynamic(() => import('../components/Apps/Phone/Phone'), {
	loading: () => <LoadingComponent />,
	ssr: false,
});

const Messages = dynamic(() => import('../components/Apps/Messages/Messages'), {
	loading: () => <LoadingComponent />,
	ssr: false,
});

const Music = dynamic(() => import('../components/Apps/Music/Music'), {
	loading: () => <LoadingComponent />,
	ssr: false,
});

const Safari = dynamic(() => import('../components/Apps/Safari/Safari'), {
	loading: () => <LoadingComponent />,
	ssr: false,
});

const Weather = dynamic(() => import('../components/Apps/Weather/Weather'), {
	loading: () => <LoadingComponent />,
	ssr: false,
});

const Reminders = dynamic(() => import('../components/Apps/Reminders/Reminders'), {
	loading: () => <LoadingComponent />,
	ssr: false,
});

const TextEdit = dynamic(() => import('../components/Apps/TextEdit/TextEdit'), {
	loading: () => <LoadingComponent />,
	ssr: false,
});

const ActivityMonitor = dynamic(
	() => import('../components/Apps/ActivityMonitor/ActivityMonitor'),
	{
		loading: () => <LoadingComponent />,
		ssr: false,
	}
);

const Contacts = dynamic(() => import('../components/Apps/Contacts/Contacts'), {
	loading: () => <LoadingComponent />,
	ssr: false,
});

const VoiceMemos = dynamic(() => import('../components/Apps/VoiceMemos/VoiceMemos'), {
	loading: () => <LoadingComponent />,
	ssr: false,
});

const Compass = dynamic(() => import('../components/Apps/Compass/Compass'), {
	loading: () => <LoadingComponent />,
	ssr: false,
});

const Flappy = dynamic(() => import('../components/Apps/Flappy/Flappy'), {
	loading: () => <LoadingComponent />,
	ssr: false,
});

export const APP_COMPONENT_MAP: Record<Exclude<AppComponentName, 'placeholder'>, ComponentType> = {
	Calculator,
	Notes,
	Finder,
	Files,
	Terminal,
	Settings,
	Photos,
	Clock,
	Camera,
	Calendar,
	Mail,
	Maps,
	Messages,
	Music,
	Phone,
	Safari,
	Weather,
	Reminders,
	TextEdit,
	ActivityMonitor,
	Contacts,
	VoiceMemos,
	Compass,
	Flappy,
} as const;

/**
 * Get component by name with dynamic loading
 * Type-safe: unknown / placeholder names return null instead of crashing.
 */
export function getAppComponent(componentName: AppComponentName | string): ComponentType | null {
	if (!isValidComponentName(componentName)) return null;
	return APP_COMPONENT_MAP[componentName];
}
