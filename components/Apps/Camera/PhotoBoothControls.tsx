'use client';

import React from 'react';
import Image from 'next/image';
import {
	Camera as CameraIcon,
	Film,
	Image as ImageIcon,
	RefreshCw,
	Sparkles,
	Video as VideoIcon,
} from 'lucide-react';
import { triggerHaptic } from '../../../utils/haptic';
import { getCssFilter } from './cameraFilters';
import {
	CAMERA_OVERLAYS,
	CameraMode,
	CameraOverlayType,
	FILTER_LABELS,
	FILTER_TYPES,
	FilterType,
} from './types';

interface PhotoBoothControlsProps {
	mode: CameraMode;
	setMode: (mode: CameraMode) => void;
	isRecording: boolean;
	lastPhoto: string | null;
	currentFilter: FilterType;
	setCurrentFilter: (filter: FilterType) => void;
	overlay: CameraOverlayType;
	setOverlay: (overlay: CameraOverlayType) => void;
	showEffects: boolean;
	toggleEffects: () => void;
	hasMultipleCameras: boolean;
	onShutterClick: () => void;
	flipCamera: () => void;
}

export const PhotoBoothControls: React.FC<PhotoBoothControlsProps> = ({
	mode,
	setMode,
	isRecording,
	lastPhoto,
	currentFilter,
	setCurrentFilter,
	overlay,
	setOverlay,
	showEffects,
	toggleEffects,
	hasMultipleCameras,
	onShutterClick,
	flipCamera,
}) => {
	const isVideoMode = mode === 'VIDEO' || mode === 'SLO-MO';
	const isStripMode = mode === 'STRIP';

	return (
		<>
			{/* Collapsible Desktop Effects Filter & Frame Strip */}
			{showEffects && (
				<div
					role="region"
					aria-label="Photo Booth effects"
					className="hidden @xl:flex flex-col shrink-0 gap-2 px-5 py-2.5 bg-[#18181a] border-t border-white/10"
				>
					<div className="flex items-center justify-center gap-1.5 flex-wrap">
						{FILTER_TYPES.map(filter => {
							const active = currentFilter === filter;
							return (
								<button
									key={filter}
									type="button"
									onClick={() => {
										triggerHaptic('light');
										setCurrentFilter(filter);
									}}
									aria-pressed={active}
									className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-all active:scale-95 ${
										active
											? 'bg-white/15 border-white/35 text-white shadow-xs'
											: 'bg-white/[0.04] border-white/10 text-white/75 hover:bg-white/10 hover:text-white'
									}`}
								>
									<span
										aria-hidden="true"
										className="w-3.5 h-3.5 rounded-sm shrink-0 bg-gradient-to-br from-[#d4a373] via-[#6b9080] to-[#3d5a80] border border-white/20"
										style={{ filter: getCssFilter(filter) }}
									/>
									<span>{FILTER_LABELS[filter]}</span>
								</button>
							);
						})}
					</div>
					<div className="flex items-center justify-center gap-1.5">
						<span className="text-[10px] uppercase tracking-wider text-white/45 mr-1">
							Frame
						</span>
						{CAMERA_OVERLAYS.map(item => {
							const active = overlay === item.id;
							return (
								<button
									key={item.id}
									type="button"
									onClick={() => {
										triggerHaptic('light');
										setOverlay(item.id);
									}}
									aria-pressed={active}
									className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border transition-all active:scale-95 ${
										active
											? 'bg-[#ffd60a]/20 border-[#ffd60a]/60 text-[#ffd60a]'
											: 'bg-white/[0.04] border-white/10 text-white/70 hover:text-white'
									}`}
								>
									{item.label}
								</button>
							);
						})}
					</div>
				</div>
			)}

			{/* Authentic macOS Photo Booth Bottom Bar */}
			<div className="hidden @xl:flex h-[68px] shrink-0 items-center justify-between px-6 bg-[#1c1c1e] border-t border-white/10">
				{/* Left: Segmented Photo/Video Mode Switch + Gallery Thumbnail */}
				<div className="flex items-center gap-3 min-w-[168px]">
					<div
						role="tablist"
						aria-label="Capture mode"
						className="inline-flex items-center p-0.5 rounded-lg bg-white/[0.08] border border-white/10"
					>
						<button
							type="button"
							role="tab"
							aria-selected={!isVideoMode && !isStripMode}
							onClick={() => {
								triggerHaptic('light');
								setMode('PHOTO');
							}}
							className={`inline-flex items-center gap-1.5 px-2.5 h-7 rounded-md text-xs font-medium transition-all ${
								!isVideoMode && !isStripMode
									? 'bg-white/20 text-white shadow-xs'
									: 'text-white/60 hover:text-white/90'
							}`}
						>
							<CameraIcon aria-hidden="true" size={13} />
							<span>Photo</span>
						</button>
						<button
							type="button"
							role="tab"
							aria-selected={isStripMode}
							onClick={() => {
								triggerHaptic('light');
								setMode('STRIP');
							}}
							className={`inline-flex items-center gap-1.5 px-2.5 h-7 rounded-md text-xs font-medium transition-all ${
								isStripMode
									? 'bg-white/20 text-white shadow-xs'
									: 'text-white/60 hover:text-white/90'
							}`}
						>
							<Film aria-hidden="true" size={13} />
							<span>4-Strip</span>
						</button>
						<button
							type="button"
							role="tab"
							aria-selected={isVideoMode}
							onClick={() => {
								triggerHaptic('light');
								setMode('VIDEO');
							}}
							className={`inline-flex items-center gap-1.5 px-2.5 h-7 rounded-md text-xs font-medium transition-all ${
								isVideoMode
									? 'bg-white/20 text-white shadow-xs'
									: 'text-white/60 hover:text-white/90'
							}`}
						>
							<VideoIcon aria-hidden="true" size={13} />
							<span>Video</span>
						</button>
					</div>

					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							window.dispatchEvent(new CustomEvent<string>('ilmi:open-app', { detail: 'photos' }));
						}}
						aria-label="View recent photos"
						title="Open Photos"
						className="w-9 h-9 rounded-lg border border-white/15 overflow-hidden flex items-center justify-center bg-white/[0.06] hover:bg-white/12 active:scale-95 transition-all shrink-0"
					>
						{lastPhoto ? (
							<Image
								src={lastPhoto}
								alt="Last photo"
								width={36}
								height={36}
								className="w-full h-full object-cover"
								unoptimized={true}
							/>
						) : (
							<ImageIcon aria-hidden="true" size={15} className="text-white/65" />
						)}
					</button>
				</div>

				{/* Center: Iconic macOS Photo Booth Red Shutter Button */}
				<button
					type="button"
					onClick={() => {
						triggerHaptic('medium');
						onShutterClick();
					}}
					aria-label={
						isVideoMode ? (isRecording ? 'Stop recording' : 'Start recording') : 'Take photo'
					}
					className="w-12 h-12 rounded-full bg-[#ff3b30] hover:bg-[#ff453a] ring-2 ring-white/25 ring-offset-2 ring-offset-[#1c1c1e] flex items-center justify-center shadow-lg active:scale-95 transition-all"
				>
					{isVideoMode ? (
						isRecording ? (
							<span aria-hidden="true" className="w-4 h-4 rounded-[4px] bg-white" />
						) : (
							<VideoIcon aria-hidden="true" size={20} className="text-white" />
						)
					) : (
						<CameraIcon aria-hidden="true" size={20} className="text-white" />
					)}
				</button>

				{/* Right: Effects Pill + Optional Flip Camera */}
				<div className="flex items-center justify-end gap-2 min-w-[168px]">
					<button
						type="button"
						onClick={() => {
							triggerHaptic('light');
							toggleEffects();
						}}
						aria-expanded={showEffects}
						className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-xs font-medium border transition-all active:scale-95 ${
							showEffects || currentFilter !== 'none'
								? 'bg-white/20 border-white/30 text-white'
								: 'bg-white/[0.08] border-white/12 text-white/85 hover:bg-white/15'
						}`}
					>
						<Sparkles aria-hidden="true" size={13} />
						<span>Effects</span>
						{currentFilter !== 'none' && (
							<span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[#e5b324]" />
						)}
					</button>

					{hasMultipleCameras && (
						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								flipCamera();
							}}
							aria-label="Switch camera"
							title="Switch camera"
							className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/15 border border-white/12 flex items-center justify-center active:scale-95 transition-all"
						>
							<RefreshCw aria-hidden="true" size={14} className="text-white/90" />
						</button>
					)}
				</div>
			</div>
		</>
	);
};
