'use client';

import { triggerHaptic } from '@/utils/haptic';
import {
	MAX_STORY_SUBJECT_SCALE,
	MIN_STORY_SUBJECT_SCALE,
	type StoryBackgroundMode,
	type StoryFrameStyle,
} from '../socialStudioUtils';
import { IosSwitch } from './IosSwitch';

const STORY_STYLES: { id: StoryFrameStyle; label: string }[] = [
	{ id: 'story', label: 'IG Story' },
	{ id: 'iphone', label: 'iPhone Frame' },
	{ id: 'polaroid', label: 'Polaroid' },
	{ id: 'receipt', label: 'Receipt' },
];

const STORY_BACKGROUNDS: { id: StoryBackgroundMode; label: string }[] = [
	{ id: 'none', label: 'None' },
	{ id: 'photo', label: 'Photo' },
	{ id: 'blur', label: 'Blur' },
	{ id: 'dark', label: 'Dark' },
	{ id: 'light', label: 'Light' },
];

interface StoryControlsProps {
	storyStyle: StoryFrameStyle;
	setStoryStyle: (style: StoryFrameStyle) => void;
	storyBackground: StoryBackgroundMode;
	setStoryBackground: (bg: StoryBackgroundMode) => void;
	storySubjectScale: number;
	setStorySubjectScale: (scale: number) => void;
	storyCaption: string;
	setStoryCaption: (value: string) => void;
	showDate: boolean;
	setShowDate: (next: boolean) => void;
	showWatermark: boolean;
	setShowWatermark: (next: boolean) => void;
}

export function StoryControls({
	storyStyle,
	setStoryStyle,
	storyBackground,
	setStoryBackground,
	storySubjectScale,
	setStorySubjectScale,
	storyCaption,
	setStoryCaption,
	showDate,
	setShowDate,
	showWatermark,
	setShowWatermark,
}: StoryControlsProps) {
	return (
		<>
			<div className="rounded-[14px] bg-[#1c1c1e] border border-white/[0.07] divide-y divide-white/[0.07] overflow-hidden">
				<div className="p-3 space-y-2">
					<p className="text-[11px] font-medium text-white/55">9:16 Frame</p>
					<div className="grid grid-cols-2 gap-1.5">
						{STORY_STYLES.map(s => (
							<button
								key={s.id}
								type="button"
								aria-pressed={storyStyle === s.id}
								onClick={() => {
									triggerHaptic('light');
									setStoryStyle(s.id);
								}}
								className={`py-2 px-2.5 rounded-[10px] text-[11.5px] font-medium transition-all active:scale-[0.98] ${
									storyStyle === s.id
										? 'bg-[#3a3a3c] text-white ring-1 ring-white/25'
										: 'bg-white/[0.04] text-white/75 hover:bg-white/[0.09]'
								}`}
							>
								{s.label}
							</button>
						))}
					</div>
				</div>

				<div className="p-3 space-y-2">
					<p className="text-[11px] font-medium text-white/55">Background</p>
					<div
						role="group"
						aria-label="Story background"
						className="grid grid-cols-5 gap-1 p-[3px] rounded-[10px] bg-black/35"
					>
						{STORY_BACKGROUNDS.map(bg => (
							<button
								key={bg.id}
								type="button"
								aria-pressed={storyBackground === bg.id}
								onClick={() => {
									triggerHaptic('light');
									setStoryBackground(bg.id);
								}}
								className={`h-[26px] flex items-center justify-center rounded-[7px] text-[10.5px] leading-none font-medium whitespace-nowrap transition-all ${
									storyBackground === bg.id
										? 'bg-[#3a3a3c] text-white shadow-xs'
										: 'text-white/65 hover:text-white'
								}`}
							>
								{bg.label}
							</button>
						))}
					</div>
				</div>

				<div className="p-3 space-y-2">
					<div className="flex items-center justify-between gap-2">
						<label
							htmlFor="share-studio-photo-size"
							className="text-[11px] font-medium text-white/55"
						>
							Photo Size
						</label>
						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								setStorySubjectScale(1);
							}}
							aria-label="Reset photo size to 100%"
							className="text-[11px] font-medium text-white/80 hover:text-white tabular-nums transition-colors"
							title="Reset to 100%"
						>
							{Math.round(storySubjectScale * 100)}%
						</button>
					</div>
					<input
						id="share-studio-photo-size"
						type="range"
						min={Math.round(MIN_STORY_SUBJECT_SCALE * 100)}
						max={Math.round(MAX_STORY_SUBJECT_SCALE * 100)}
						step={1}
						value={Math.round(storySubjectScale * 100)}
						onChange={e => setStorySubjectScale(Number(e.target.value) / 100)}
						aria-label="Photo size"
						className="w-full h-1 accent-[#0a84ff] cursor-pointer"
					/>
				</div>
			</div>

			<div className="rounded-[14px] bg-[#1c1c1e] border border-white/[0.07] divide-y divide-white/[0.07] overflow-hidden">
				<label className="px-3 py-2.5 block space-y-1">
					<span className="text-[11px] font-medium text-white/55">Caption</span>
					<input
						type="text"
						maxLength={55}
						value={storyCaption}
						onChange={e => setStoryCaption(e.target.value)}
						placeholder="Add a caption..."
						className="w-full bg-transparent text-[16px] @[640px]:text-[12px] text-white placeholder:text-white/35 outline-none"
					/>
				</label>
				<div className="px-3 py-2.5 flex items-center justify-between">
					<span className="text-[12px] text-white/90">Date Stamp</span>
					<IosSwitch checked={showDate} onChange={setShowDate} label="Show date stamp" />
				</div>
				<div className="px-3 py-2.5 flex items-center justify-between">
					<span className="text-[12px] text-white/90">iLmi OS Badge</span>
					<IosSwitch
						checked={showWatermark}
						onChange={setShowWatermark}
						label="Show iLmi OS badge"
					/>
				</div>
			</div>

			{storyBackground === 'none' && (
				<p className="px-1 text-[11px] text-white/45 leading-relaxed">
					Exports a transparent PNG with no background, ready to layer on Stories.
				</p>
			)}
		</>
	);
}
