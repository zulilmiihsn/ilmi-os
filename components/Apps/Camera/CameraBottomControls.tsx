'use client';

import React from 'react';
import Image from 'next/image';
import { Image as ImageIcon, RefreshCw } from 'lucide-react';
import { triggerHaptic } from '../../../utils/haptic';
import { CameraMode } from './types';

interface CameraBottomControlsProps {
	mode: CameraMode;
	isRecording: boolean;
	lastPhoto: string | null;
	onShutterClick: () => void;
	flipCamera: () => void;
}

export const CameraBottomControls: React.FC<CameraBottomControlsProps> = ({
	mode,
	isRecording,
	lastPhoto,
	onShutterClick,
	flipCamera,
}) => {
	const isVideoMode = mode === 'VIDEO' || mode === 'SLO-MO';

	return (
		<div className="@xl:hidden shrink-0 bg-black z-20 pt-3 px-8 pb-safe ios-floating-dock-inset">
			<div className="flex items-center justify-between max-w-[320px] mx-auto">
				{/* Gallery Thumbnail */}
				<button
					type="button"
					onClick={() => {
						window.dispatchEvent(new CustomEvent<string>('ilmi:open-app', { detail: 'photos' }));
					}}
					className="ios-glass-circle-dark w-12 h-12 rounded-xl overflow-hidden flex items-center justify-center active:scale-90 transition-transform"
					aria-label="View recent photos"
				>
					{lastPhoto ? (
						<Image
							src={lastPhoto}
							alt="Last photo"
							width={48}
							height={48}
							className="w-full h-full object-cover"
							unoptimized={true}
						/>
					) : (
						<ImageIcon aria-hidden="true" size={19} className="text-white/80" />
					)}
				</button>

				{/* Shutter Button - Authentic Apple Double-Ring */}
				<button
					type="button"
					onClick={onShutterClick}
					className="w-[72px] h-[72px] rounded-full flex items-center justify-center active:scale-95 transition-transform duration-100 border-[3.5px] border-white p-[3px]"
					aria-label={
						isVideoMode ? (isRecording ? 'Stop recording' : 'Start recording') : 'Take photo'
					}
				>
					{isVideoMode ? (
						isRecording ? (
							<div className="w-[28px] h-[28px] bg-ios-red rounded-md transition-all" />
						) : (
							<div className="w-full h-full rounded-full bg-ios-red transition-all" />
						)
					) : (
						<div className="w-full h-full rounded-full bg-white transition-all" />
					)}
				</button>

				{/* Flip Camera */}
				<button
					type="button"
					onClick={() => {
						triggerHaptic('light');
						flipCamera();
					}}
					className="ios-glass-circle-dark w-12 h-12 rounded-full text-white flex items-center justify-center active:scale-90 transition-transform"
					aria-label="Switch camera"
				>
					<RefreshCw aria-hidden="true" size={19} />
				</button>
			</div>
		</div>
	);
};
