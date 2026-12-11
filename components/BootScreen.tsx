import { memo } from 'react';
import { INITIAL_BOOT_PROGRESS } from '@/utils/bootPreload';

interface BootScreenProps {
	progress?: number;
	exiting?: boolean;
}

const BootScreen = ({ progress = INITIAL_BOOT_PROGRESS, exiting = false }: BootScreenProps) => {
	const clamped = Math.max(0.02, Math.min(1, progress));

	return (
		<div
			className={`fixed inset-0 bg-[#0b0b0d] z-[9999] flex flex-col items-center justify-center touch-none select-none transition-opacity duration-200 ease-out motion-reduce:transition-none ${
				exiting ? 'opacity-0 pointer-events-none' : 'opacity-100 cursor-none'
			}`}
			role="status"
			aria-label="Loading"
			aria-hidden={exiting ? 'true' : undefined}
		>
			<svg
				className="w-20 h-20 sm:w-[88px] sm:h-[88px] text-white fill-current"
				viewBox="0 0 24 24"
				xmlns="http://www.w3.org/2000/svg"
				aria-hidden="true"
				focusable="false"
			>
				<path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
			</svg>
			<div
				aria-hidden="true"
				className="mt-14 w-[176px] sm:w-[200px] h-[4px] rounded-full bg-white/20 overflow-hidden"
			>
				<div
					className="h-full w-full origin-left rounded-full bg-white/95 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
					style={{ transform: `scaleX(${clamped})` }}
				/>
			</div>
			<span className="sr-only">Loading</span>
		</div>
	);
};

export default memo(BootScreen);
