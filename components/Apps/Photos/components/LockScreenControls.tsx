'use client';

import { triggerHaptic } from '@/utils/haptic';
import {
	LOCK_CLOCK_COLORS,
	NOTIF_ICON_PATH,
	type LockClockFont,
	type LockNotifApp,
} from '../socialStudioUtils';
import { IosSwitch } from './IosSwitch';

const CLOCK_FONTS: { id: LockClockFont; label: string }[] = [
	{ id: 'classic', label: 'Classic' },
	{ id: 'bold', label: 'Bold' },
	{ id: 'editorial', label: 'Serif' },
	{ id: 'mono', label: 'Mono' },
];

const NOTIF_APP_IDS: LockNotifApp[] = ['Messages', 'Mail', 'Calendar', 'Flappy iLmi'];

interface LockScreenControlsProps {
	clockFont: LockClockFont;
	setClockFont: (font: LockClockFont) => void;
	clockColor: string;
	setClockColor: (color: string) => void;
	timeText: string;
	setTimeText: (value: string) => void;
	dateText: string;
	setDateText: (value: string) => void;
	showNotif: boolean;
	setShowNotif: (next: boolean) => void;
	notifApp: LockNotifApp;
	setNotifApp: (app: LockNotifApp) => void;
	notifTitle: string;
	setNotifTitle: (value: string) => void;
	notifBody: string;
	setNotifBody: (value: string) => void;
	notifTime: string;
	setNotifTime: (value: string) => void;
}

export function LockScreenControls({
	clockFont,
	setClockFont,
	clockColor,
	setClockColor,
	timeText,
	setTimeText,
	dateText,
	setDateText,
	showNotif,
	setShowNotif,
	notifApp,
	setNotifApp,
	notifTitle,
	setNotifTitle,
	notifBody,
	setNotifBody,
	notifTime,
	setNotifTime,
}: LockScreenControlsProps) {
	return (
		<>
			{/* Clock Section */}
			<div className="rounded-[14px] bg-[#1c1c1e] border border-white/[0.07] divide-y divide-white/[0.07] overflow-hidden">
				<div className="p-3 space-y-2">
					<p className="text-[11px] font-medium text-white/55">Font</p>
					<div className="grid grid-cols-4 gap-1 p-[3px] rounded-[10px] bg-black/35">
						{CLOCK_FONTS.map(f => (
							<button
								key={f.id}
								type="button"
								aria-pressed={clockFont === f.id}
								onClick={() => setClockFont(f.id)}
								className={`h-[26px] flex items-center justify-center rounded-[7px] text-[11px] leading-none font-medium transition-all ${
									clockFont === f.id
										? 'bg-[#3a3a3c] text-white shadow-xs'
										: 'text-white/65 hover:text-white'
								}`}
							>
								{f.label}
							</button>
						))}
					</div>
				</div>

				<div className="px-3 py-2.5 flex items-center justify-between gap-2">
					<span className="text-[12px] text-white/85">Color</span>
					<div className="flex items-center gap-2">
						{LOCK_CLOCK_COLORS.map(c => (
							<button
								key={c.id}
								type="button"
								onClick={() => setClockColor(c.value)}
								aria-label={c.label}
								aria-pressed={clockColor === c.value}
								className={`w-5 h-5 rounded-full transition-transform ${
									clockColor === c.value
										? 'scale-115 ring-2 ring-ios-blue ring-offset-2 ring-offset-[#1c1c1e]'
										: 'ring-1 ring-white/25'
								}`}
								style={{ backgroundColor: c.value }}
							/>
						))}
					</div>
				</div>

				<label className="px-3 py-2 flex items-center justify-between gap-2">
					<span className="text-[12px] text-white/85 shrink-0">Time</span>
					<input
						type="text"
						maxLength={8}
						value={timeText}
						onChange={e => setTimeText(e.target.value)}
						className="w-24 text-right bg-transparent text-[16px] @[640px]:text-[12px] text-white/90 outline-none focus:text-white tabular-nums"
					/>
				</label>

				<label className="px-3 py-2 flex items-center justify-between gap-2">
					<span className="text-[12px] text-white/85 shrink-0">Date</span>
					<input
						type="text"
						maxLength={32}
						value={dateText}
						onChange={e => setDateText(e.target.value)}
						className="flex-1 min-w-0 text-right bg-transparent text-[16px] @[640px]:text-[12px] text-white/90 outline-none focus:text-white"
					/>
				</label>
			</div>

			{/* Notification Section (smooth accordion collapse/expand) */}
			<div className="rounded-[14px] bg-[#1c1c1e] border border-white/[0.07] overflow-hidden">
				<div className="px-3 py-2.5 flex items-center justify-between">
					<span className="text-[12px] font-medium text-white/90">Notification</span>
					<IosSwitch
						checked={showNotif}
						onChange={setShowNotif}
						label="Toggle Lock Screen notification"
					/>
				</div>

				<div
					aria-hidden={!showNotif}
					className="grid overflow-hidden"
					style={{
						gridTemplateRows: showNotif ? '1fr' : '0fr',
						opacity: showNotif ? 1 : 0,
						transition:
							'grid-template-rows 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 190ms cubic-bezier(0.22, 1, 0.36, 1)',
					}}
				>
					<div className="min-h-0 overflow-hidden divide-y divide-white/[0.07] border-t border-white/[0.07]">
						<div className="p-2.5 grid grid-cols-4 gap-1.5">
							{NOTIF_APP_IDS.map(appId => {
								const active = notifApp === appId;
								return (
									<button
										key={appId}
										type="button"
										tabIndex={showNotif ? 0 : -1}
										onClick={() => {
											triggerHaptic('light');
											setNotifApp(appId);
											setNotifTitle(appId);
										}}
										aria-pressed={active}
										className={`flex flex-col items-center gap-1 py-1.5 px-1 rounded-[10px] transition-all duration-180 ${
											active
												? 'bg-white/14 ring-1 ring-white/25'
												: 'bg-white/[0.03] hover:bg-white/[0.08]'
										}`}
									>
										{/* eslint-disable-next-line @next/next/no-img-element */}
										<img
											src={NOTIF_ICON_PATH[appId]}
											alt=""
											className="w-6 h-6 rounded-[6px] object-cover"
										/>
										<span className="text-[10px] text-white/85 truncate w-full text-center">
											{appId === 'Flappy iLmi' ? 'Flappy' : appId}
										</span>
									</button>
								);
							})}
						</div>

						<div className="px-3 py-2 flex items-center gap-2">
							<input
								type="text"
								tabIndex={showNotif ? 0 : -1}
								maxLength={28}
								value={notifTitle}
								onChange={e => setNotifTitle(e.target.value)}
								placeholder="Title"
								aria-label="Notification title"
								className="flex-1 min-w-0 bg-transparent text-[16px] @[640px]:text-[12px] font-medium text-white placeholder:text-white/35 outline-none"
							/>
							<span className="h-3.5 w-[1px] bg-white/12" aria-hidden="true" />
							<input
								type="text"
								tabIndex={showNotif ? 0 : -1}
								maxLength={10}
								value={notifTime}
								onChange={e => setNotifTime(e.target.value)}
								placeholder="now"
								aria-label="Notification time"
								className="w-16 text-right bg-transparent text-[16px] @[640px]:text-[11.5px] text-white/60 placeholder:text-white/35 outline-none"
							/>
						</div>

						<div className="px-3 py-2">
							<input
								type="text"
								tabIndex={showNotif ? 0 : -1}
								maxLength={85}
								value={notifBody}
								onChange={e => setNotifBody(e.target.value)}
								placeholder="Notification message..."
								aria-label="Notification message"
								className="w-full bg-transparent text-[16px] @[640px]:text-[12px] text-white/90 placeholder:text-white/35 outline-none"
							/>
						</div>
					</div>
				</div>
			</div>
		</>
	);
}
