'use client';

import { triggerHaptic } from '@/utils/haptic';

interface IosSwitchProps {
	checked: boolean;
	onChange: (next: boolean) => void;
	label: string;
}

/** Authentic Apple iOS UISwitch control (replaces browser-native checkbox). */
export function IosSwitch({ checked, onChange, label }: IosSwitchProps) {
	return (
		<button
			type="button"
			role="switch"
			aria-checked={checked}
			aria-label={label}
			onClick={() => {
				triggerHaptic('light');
				onChange(!checked);
			}}
			className={`relative inline-flex h-[26px] w-[44px] shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-ios-blue ${
				checked ? 'bg-ios-green' : 'bg-white/20'
			}`}
		>
			<span
				aria-hidden="true"
				className={`inline-block h-[22px] w-[22px] rounded-full bg-white shadow-[0_2px_4px_rgba(0,0,0,0.3)] transition-transform duration-200 ${
					checked ? 'translate-x-[20px]' : 'translate-x-[2px]'
				}`}
			/>
		</button>
	);
}
