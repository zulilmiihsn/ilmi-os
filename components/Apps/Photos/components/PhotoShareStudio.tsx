'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
	Check,
	Download,
	FolderPlus,
	Share,
	Smartphone,
	Sparkles,
	Sticker,
	X,
} from 'lucide-react';
import { useFocusTrap } from '../../../../utils/hooks/useFocusTrap';
import { useRestoreFocus } from '../../../../utils/hooks/useRestoreFocus';
import { triggerHaptic } from '../../../../utils/haptic';
import { appendPhoto } from '../../../../utils/photoStorage';
import { generateId } from '../../../../utils/id';
import {
	LOCK_CLOCK_COLORS,
	formatDefaultLockTime,
	renderIosStickerDataUrl,
	renderLockScreenCard,
	renderStoryMockupCard,
	shareOrDownloadDataUrl,
	type LockClockFont,
	type LockNotifApp,
	type StickerEffect,
	type StickerShape,
	type StoryFrameStyle,
} from '../socialStudioUtils';

type StudioTab = 'lockscreen' | 'story' | 'sticker';

interface PhotoShareStudioProps {
	sourceUrl: string;
	photoTitle?: string;
	onClose: () => void;
	onSavedToLibrary?: (message: string) => void;
}

const CLOCK_FONTS: { id: LockClockFont; label: string }[] = [
	{ id: 'classic', label: 'Classic' },
	{ id: 'bold', label: 'Bold' },
	{ id: 'editorial', label: 'Editorial' },
	{ id: 'mono', label: 'Mono' },
];

const NOTIF_APPS: LockNotifApp[] = ['Messages', 'Mail', 'Calendar', 'Flappy iLmi'];

const STORY_STYLES: { id: StoryFrameStyle; label: string }[] = [
	{ id: 'iphone', label: 'iPhone Frame' },
	{ id: 'story', label: 'IG Story' },
	{ id: 'polaroid', label: 'Polaroid' },
	{ id: 'receipt', label: 'Receipt' },
];

const STICKER_SHAPES: { id: StickerShape; label: string }[] = [
	{ id: 'rounded', label: 'Squircle' },
	{ id: 'circle', label: 'Circle' },
	{ id: 'heart', label: 'Heart' },
	{ id: 'star', label: 'Star' },
	{ id: 'stamp', label: 'Stamp' },
];

const STICKER_EFFECTS: { id: StickerEffect; label: string }[] = [
	{ id: 'classic', label: 'Classic' },
	{ id: 'puffy', label: 'Puffy 3D' },
	{ id: 'foil', label: 'Foil' },
	{ id: 'outline', label: 'Outline' },
];

export const PhotoShareStudio: React.FC<PhotoShareStudioProps> = ({
	sourceUrl,
	photoTitle,
	onClose,
	onSavedToLibrary,
}) => {
	const rootRef = useRef<HTMLDivElement>(null);
	const closeBtnRef = useRef<HTMLButtonElement>(null);
	useRestoreFocus(true, rootRef);
	useFocusTrap(true, rootRef);

	const initialClock = formatDefaultLockTime();
	const [tab, setTab] = useState<StudioTab>('lockscreen');

	// Lock Screen options
	const [clockFont, setClockFont] = useState<LockClockFont>('classic');
	const [clockColor, setClockColor] = useState<string>('#ffffff');
	const [timeText, setTimeText] = useState<string>(initialClock.timeText);
	const [dateText, setDateText] = useState<string>(initialClock.dateText);
	const [showNotif, setShowNotif] = useState<boolean>(true);
	const [notifApp, setNotifApp] = useState<LockNotifApp>('Messages');
	const [notifTitle, setNotifTitle] = useState<string>('Messages');
	const [notifBody, setNotifBody] = useState<string>('wait — you built this inside a browser?!');
	const [notifTime, setNotifTime] = useState<string>('now');

	// Story & iPhone Mockup options
	const [storyStyle, setStoryStyle] = useState<StoryFrameStyle>('iphone');
	const [storyCaption, setStoryCaption] = useState<string>('');
	const [showDate, setShowDate] = useState<boolean>(true);
	const [showWatermark, setShowWatermark] = useState<boolean>(true);

	// iOS Sticker options
	const [stickerShape, setStickerShape] = useState<StickerShape>('rounded');
	const [stickerEffect, setStickerEffect] = useState<StickerEffect>('foil');
	const [stickerLabel, setStickerLabel] = useState<string>('');

	// Live preview state
	const [previewUrl, setPreviewUrl] = useState<string | null>(null);
	const [rendering, setRendering] = useState<boolean>(false);
	const [actionBusy, setActionBusy] = useState<boolean>(false);
	const [toast, setToast] = useState<string | null>(null);

	useEffect(() => {
		closeBtnRef.current?.focus();
	}, []);

	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				e.stopPropagation();
				onClose();
			}
		};
		document.addEventListener('keydown', onKey);
		return () => document.removeEventListener('keydown', onKey);
	}, [onClose]);

	// Re-render live studio preview whenever controls change (debounced 140ms)
	useEffect(() => {
		let cancelled = false;
		setRendering(true);
		const timer = window.setTimeout(() => {
			const job =
				tab === 'lockscreen'
					? renderLockScreenCard(sourceUrl, {
							clockFont,
							clockColor,
							timeText,
							dateText,
							showNotif,
							notifApp,
							notifTitle,
							notifBody,
							notifTime,
							showWatermark,
						})
					: tab === 'story'
						? renderStoryMockupCard(sourceUrl, {
								style: storyStyle,
								caption: storyCaption,
								showDate,
								showWatermark,
							})
						: renderIosStickerDataUrl(sourceUrl, {
								shape: stickerShape,
								effect: stickerEffect,
								label: stickerLabel,
							});

			void job
				.then(url => {
					if (!cancelled) {
						setPreviewUrl(url);
					}
				})
				.catch(() => {
					if (!cancelled) setToast('Could not render preview.');
				})
				.finally(() => {
					if (!cancelled) setRendering(false);
				});
		}, 140);

		return () => {
			cancelled = true;
			window.clearTimeout(timer);
		};
	}, [
		tab,
		sourceUrl,
		clockFont,
		clockColor,
		timeText,
		dateText,
		showNotif,
		notifApp,
		notifTitle,
		notifBody,
		notifTime,
		storyStyle,
		storyCaption,
		showDate,
		showWatermark,
		stickerShape,
		stickerEffect,
		stickerLabel,
	]);

	const exportFilename =
		tab === 'lockscreen'
			? `ilmi-lockscreen-${Date.now()}.png`
			: tab === 'story'
				? `ilmi-${storyStyle}-${Date.now()}.png`
				: `ilmi-sticker-${Date.now()}.png`;

	const handleShareOrDownload = async () => {
		if (!previewUrl || actionBusy) return;
		setActionBusy(true);
		setToast(null);
		try {
			triggerHaptic('medium');
			const outcome = await shareOrDownloadDataUrl(
				previewUrl,
				exportFilename,
				photoTitle || 'Created on iLmi OS'
			);
			setToast(outcome === 'shared' ? 'Opened Share Sheet.' : 'Saved PNG to device.');
		} finally {
			setActionBusy(false);
		}
	};

	const handleDownloadDirect = () => {
		if (!previewUrl) return;
		triggerHaptic('light');
		const link = document.createElement('a');
		link.href = previewUrl;
		link.download = exportFilename;
		link.click();
		setToast('Downloaded high-res PNG.');
	};

	const handleSaveToLibrary = () => {
		if (!previewUrl || actionBusy) return;
		setActionBusy(true);
		try {
			const label =
				tab === 'lockscreen'
					? 'iOS Lock Screen Card'
					: tab === 'story'
						? 'iOS Story Card'
						: 'iOS Sticker';
			const saved = appendPhoto({
				id: generateId('photo'),
				url: previewUrl,
				date: new Date().toISOString(),
				type: 'photo',
				source: 'camera',
				isFavorite: false,
				title: label,
			});
			if (!saved.ok) {
				setToast(saved.message);
				return;
			}
			triggerHaptic('medium');
			setToast(`Saved ${label} to Photos.`);
			onSavedToLibrary?.(`Saved ${label} to Photos.`);
		} finally {
			setActionBusy(false);
		}
	};

	return (
		<div
			ref={rootRef}
			role="dialog"
			aria-modal="true"
			aria-label="iOS Share Studio"
			onClick={e => e.stopPropagation()}
			className="absolute inset-0 z-60 flex flex-col bg-[#0b0b0e]/96 backdrop-blur-2xl text-white overflow-hidden"
		>
			{/* Native iOS Sheet Header */}
			<div className="flex items-center justify-between px-4 py-3 border-b border-white/10 shrink-0">
				<div className="flex items-center gap-2 min-w-0">
					<Sparkles aria-hidden="true" className="w-4 h-4 text-[#ffd60a] shrink-0" />
					<h2 className="text-[14px] font-semibold tracking-tight truncate">iOS Share Studio</h2>
				</div>

				{/* Compact iOS Segmented Control */}
				<div
					role="tablist"
					aria-label="Share studio mode"
					className="inline-flex items-center p-0.5 rounded-full bg-white/10 border border-white/12 text-[11px] font-medium"
				>
					<button
						type="button"
						role="tab"
						aria-selected={tab === 'lockscreen'}
						onClick={() => {
							triggerHaptic('light');
							setTab('lockscreen');
						}}
						className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full transition-all ${
							tab === 'lockscreen' ? 'bg-white text-black font-semibold' : 'text-white/75 hover:text-white'
						}`}
					>
						<Smartphone aria-hidden="true" className="w-3 h-3" />
						<span>Lock Screen</span>
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={tab === 'story'}
						onClick={() => {
							triggerHaptic('light');
							setTab('story');
						}}
						className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full transition-all ${
							tab === 'story' ? 'bg-white text-black font-semibold' : 'text-white/75 hover:text-white'
						}`}
					>
						<Share aria-hidden="true" className="w-3 h-3" />
						<span>Story</span>
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={tab === 'sticker'}
						onClick={() => {
							triggerHaptic('light');
							setTab('sticker');
						}}
						className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full transition-all ${
							tab === 'sticker' ? 'bg-white text-black font-semibold' : 'text-white/75 hover:text-white'
						}`}
					>
						<Sticker aria-hidden="true" className="w-3 h-3" />
						<span>Sticker</span>
					</button>
				</div>

				<button
					ref={closeBtnRef}
					type="button"
					onClick={onClose}
					aria-label="Close Share Studio"
					className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/90 active:scale-95 transition-all"
				>
					<X aria-hidden="true" className="w-4 h-4" />
				</button>
			</div>

			{/* Main Split Workspace (Preview Left/Top, Controls Right/Bottom) */}
			<div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
				{/* Live High-Res Preview Stage */}
				<div className="flex-1 min-h-[220px] flex items-center justify-center p-4 bg-gradient-to-b from-black/30 to-black/60 relative overflow-hidden">
					<div
						className={`relative flex items-center justify-center rounded-2xl overflow-hidden shadow-2xl border border-white/15 ${
							tab === 'sticker'
								? 'w-[min(62vw,300px)] aspect-square bg-[conic-gradient(#1f2937_90deg,#111827_90deg_180deg,#1f2937_180deg_270deg,#111827_270deg)] [background-size:20px_20px]'
								: 'h-full max-h-[440px] md:max-h-[540px] aspect-[9/16] bg-zinc-950'
						}`}
					>
						{previewUrl ? (
							// eslint-disable-next-line @next/next/no-img-element
							<img
								src={previewUrl}
								alt="Live share card preview"
								className={`w-full h-full object-contain transition-opacity duration-150 ${
									rendering ? 'opacity-65' : 'opacity-100'
								}`}
							/>
						) : (
							<div className="w-full h-full animate-pulse bg-white/8" />
						)}
					</div>

					{toast && (
						<div
							role="status"
							className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-[#1c1c1e]/95 border border-white/15 text-[11px] font-medium flex items-center gap-1.5 shadow-lg"
						>
							<Check aria-hidden="true" className="w-3.5 h-3.5 text-emerald-400" />
							<span>{toast}</span>
						</div>
					)}
				</div>

				{/* Compact Native Controls Panel */}
				<div className="w-full md:w-[300px] shrink-0 border-t md:border-t-0 md:border-l border-white/10 bg-[#141417] flex flex-col max-h-[46%] md:max-h-none">
					<div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 text-xs">
						{tab === 'lockscreen' && (
							<>
								<div className="space-y-1.5">
									<p className="text-[11px] font-medium text-white/60">Clock Style</p>
									<div className="grid grid-cols-4 gap-1.5">
										{CLOCK_FONTS.map(f => (
											<button
												key={f.id}
												type="button"
												onClick={() => setClockFont(f.id)}
												className={`py-1.5 rounded-lg text-[11px] font-medium border transition-all ${
													clockFont === f.id
														? 'bg-ios-blue border-ios-blue text-white'
														: 'bg-white/6 border-white/10 text-white/80 hover:bg-white/12'
												}`}
											>
												{f.label}
											</button>
										))}
									</div>
								</div>

								<div className="flex items-center justify-between gap-2">
									<span className="text-[11px] font-medium text-white/60">Clock Tint</span>
									<div className="flex items-center gap-2">
										{LOCK_CLOCK_COLORS.map(c => (
											<button
												key={c.id}
												type="button"
												onClick={() => setClockColor(c.value)}
												aria-label={c.label}
												aria-pressed={clockColor === c.value}
												className={`w-5 h-5 rounded-full border transition-transform ${
													clockColor === c.value
														? 'scale-115 border-ios-blue ring-2 ring-ios-blue/50'
														: 'border-white/30'
												}`}
												style={{ backgroundColor: c.value }}
											/>
										))}
									</div>
								</div>

								<div className="grid grid-cols-2 gap-2">
									<label className="space-y-1">
										<span className="text-[10px] text-white/55">Time</span>
										<input
											type="text"
											maxLength={8}
											value={timeText}
											onChange={e => setTimeText(e.target.value)}
											className="w-full rounded-lg bg-white/8 border border-white/10 px-2.5 py-1.5 text-xs text-white outline-none focus:border-ios-blue"
										/>
									</label>
									<label className="space-y-1">
										<span className="text-[10px] text-white/55">Date</span>
										<input
											type="text"
											maxLength={32}
											value={dateText}
											onChange={e => setDateText(e.target.value)}
											className="w-full rounded-lg bg-white/8 border border-white/10 px-2.5 py-1.5 text-xs text-white outline-none focus:border-ios-blue"
										/>
									</label>
								</div>

								<div className="pt-1 border-t border-white/10 space-y-2">
									<label className="flex items-center justify-between cursor-pointer">
										<span className="text-[11px] font-medium text-white/85">
											Custom iOS Notification
										</span>
										<input
											type="checkbox"
											checked={showNotif}
											onChange={e => setShowNotif(e.target.checked)}
											className="accent-[#0a84ff] w-4 h-4"
										/>
									</label>

									{showNotif && (
										<div className="space-y-2">
											<div className="flex items-center gap-1 flex-wrap">
												{NOTIF_APPS.map(app => (
													<button
														key={app}
														type="button"
														onClick={() => {
															setNotifApp(app);
															setNotifTitle(app);
														}}
														className={`px-2 py-0.5 rounded-full text-[10.5px] font-medium border ${
															notifApp === app
																? 'bg-white text-black border-white'
																: 'bg-white/6 border-white/10 text-white/75'
														}`}
													>
														{app}
													</button>
												))}
											</div>
											<div className="grid grid-cols-3 gap-1.5">
												<input
													type="text"
													maxLength={28}
													value={notifTitle}
													onChange={e => setNotifTitle(e.target.value)}
													placeholder="Sender / App"
													aria-label="Notification title"
													className="col-span-2 rounded-lg bg-white/8 border border-white/10 px-2.5 py-1.5 text-xs text-white outline-none focus:border-ios-blue"
												/>
												<input
													type="text"
													maxLength={10}
													value={notifTime}
													onChange={e => setNotifTime(e.target.value)}
													placeholder="now"
													aria-label="Notification time"
													className="rounded-lg bg-white/8 border border-white/10 px-2 py-1.5 text-xs text-white outline-none focus:border-ios-blue"
												/>
											</div>
											<input
												type="text"
												maxLength={85}
												value={notifBody}
												onChange={e => setNotifBody(e.target.value)}
												placeholder="Notification message..."
												aria-label="Notification message"
												className="w-full rounded-lg bg-white/8 border border-white/10 px-2.5 py-1.5 text-xs text-white outline-none focus:border-ios-blue"
											/>
										</div>
									)}
								</div>
							</>
						)}

						{tab === 'story' && (
							<>
								<div className="space-y-1.5">
									<p className="text-[11px] font-medium text-white/60">9:16 Frame Style</p>
									<div className="grid grid-cols-2 gap-1.5">
										{STORY_STYLES.map(s => (
											<button
												key={s.id}
												type="button"
												onClick={() => setStoryStyle(s.id)}
												className={`py-2 px-2.5 rounded-xl text-[11.5px] font-medium border transition-all ${
													storyStyle === s.id
														? 'bg-ios-blue border-ios-blue text-white'
														: 'bg-white/6 border-white/10 text-white/80 hover:bg-white/12'
												}`}
											>
												{s.label}
											</button>
										))}
									</div>
								</div>

								<label className="block space-y-1">
									<span className="text-[11px] font-medium text-white/60">Caption (Optional)</span>
									<input
										type="text"
										maxLength={55}
										value={storyCaption}
										onChange={e => setStoryCaption(e.target.value)}
										placeholder="Shot on iLmi OS..."
										className="w-full rounded-xl bg-white/8 border border-white/10 px-3 py-2 text-xs text-white placeholder:text-white/40 outline-none focus:border-ios-blue"
									/>
								</label>

								<div className="space-y-2 pt-1">
									<label className="flex items-center justify-between cursor-pointer">
										<span className="text-[11.5px] text-white/85">Show Date Stamp</span>
										<input
											type="checkbox"
											checked={showDate}
											onChange={e => setShowDate(e.target.checked)}
											className="accent-[#0a84ff] w-4 h-4"
										/>
									</label>
									<label className="flex items-center justify-between cursor-pointer">
										<span className="text-[11.5px] text-white/85">iLmi OS Credit Badge</span>
										<input
											type="checkbox"
											checked={showWatermark}
											onChange={e => setShowWatermark(e.target.checked)}
											className="accent-[#0a84ff] w-4 h-4"
										/>
									</label>
								</div>
							</>
						)}

						{tab === 'sticker' && (
							<>
								<div className="space-y-1.5">
									<p className="text-[11px] font-medium text-white/60">Die-Cut Shape</p>
									<div className="flex flex-wrap gap-1.5">
										{STICKER_SHAPES.map(sh => (
											<button
												key={sh.id}
												type="button"
												onClick={() => setStickerShape(sh.id)}
												className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-all ${
													stickerShape === sh.id
														? 'bg-ios-blue border-ios-blue text-white'
														: 'bg-white/6 border-white/10 text-white/80 hover:bg-white/12'
												}`}
											>
												{sh.label}
											</button>
										))}
									</div>
								</div>

								<div className="space-y-1.5">
									<p className="text-[11px] font-medium text-white/60">iOS Sticker Effect</p>
									<div className="grid grid-cols-2 gap-1.5">
										{STICKER_EFFECTS.map(ef => (
											<button
												key={ef.id}
												type="button"
												onClick={() => setStickerEffect(ef.id)}
												className={`py-1.5 rounded-xl text-[11.5px] font-medium border transition-all ${
													stickerEffect === ef.id
														? 'bg-white text-black border-white font-semibold'
														: 'bg-white/6 border-white/10 text-white/80 hover:bg-white/12'
												}`}
											>
												{ef.label}
											</button>
										))}
									</div>
								</div>

								<label className="block space-y-1">
									<span className="text-[11px] font-medium text-white/60">Sticker Text Badge</span>
									<input
										type="text"
										maxLength={20}
										value={stickerLabel}
										onChange={e => setStickerLabel(e.target.value)}
										placeholder="e.g. POV, REAL, iLmi OS"
										className="w-full rounded-xl bg-white/8 border border-white/10 px-3 py-2 text-xs text-white placeholder:text-white/40 outline-none focus:border-ios-blue"
									/>
								</label>

								<p className="text-[11px] text-white/50 leading-relaxed">
									Exports transparent PNG with thick white die-cut edge — ready for WhatsApp & IG
									Story stickers.
								</p>
							</>
						)}
					</div>

					{/* Native Bottom Export Actions */}
					<div className="p-3 border-t border-white/10 space-y-2 bg-[#111114] pb-[max(env(safe-area-inset-bottom),0.75rem)]">
						<button
							type="button"
							onClick={() => void handleShareOrDownload()}
							disabled={!previewUrl || actionBusy}
							className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-ios-blue hover:brightness-110 px-4 py-2.5 text-[13px] font-semibold text-white active:scale-[0.98] transition-all disabled:opacity-45"
						>
							<Share aria-hidden="true" className="w-4 h-4" />
							<span>Share / Export PNG</span>
						</button>
						<div className="grid grid-cols-2 gap-2">
							<button
								type="button"
								onClick={handleDownloadDirect}
								disabled={!previewUrl}
								className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/15 px-3 py-2 text-[11.5px] font-medium text-white/90 active:scale-[0.98] transition-all disabled:opacity-45"
							>
								<Download aria-hidden="true" className="w-3.5 h-3.5" />
								<span>Download</span>
							</button>
							<button
								type="button"
								onClick={handleSaveToLibrary}
								disabled={!previewUrl || actionBusy}
								className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/15 px-3 py-2 text-[11.5px] font-medium text-white/90 active:scale-[0.98] transition-all disabled:opacity-45"
							>
								<FolderPlus aria-hidden="true" className="w-3.5 h-3.5" />
								<span>Save Copy</span>
							</button>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
};
