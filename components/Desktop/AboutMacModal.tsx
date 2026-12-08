'use client';

import { useEffect, useRef } from 'react';
import { useFocusTrap } from '@/utils/hooks/useFocusTrap';
import { useRestoreFocus } from '@/utils/hooks/useRestoreFocus';

interface AboutMacModalProps {
	isOpen: boolean;
	onClose: () => void;
	onMoreInfo: () => void;
}

const CREDIT_ROWS: readonly { label: string; value: string; emphasize?: boolean }[] = [
	{ label: 'Created by', value: 'Zul Ilmi Ihsan', emphasize: true },
	{ label: 'Version', value: 'iLmi OS 0.0.1' },
	{ label: 'Stack', value: 'Next.js 15 · React 18 · TypeScript' },
	{ label: 'UI & State', value: 'Tailwind CSS v4 · Zustand' },
	{ label: 'Shell', value: 'macOS Desktop & iOS Mobile' },
];

export default function AboutMacModal({ isOpen, onClose, onMoreInfo }: AboutMacModalProps) {
	const dialogRef = useRef<HTMLDivElement>(null);
	const moreInfoBtnRef = useRef<HTMLButtonElement>(null);

	useFocusTrap(isOpen, dialogRef);
	useRestoreFocus(isOpen, dialogRef);

	useEffect(() => {
		if (!isOpen) return;
		moreInfoBtnRef.current?.focus();
	}, [isOpen]);

	useEffect(() => {
		if (!isOpen) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				e.preventDefault();
				e.stopPropagation();
				onClose();
			}
		};
		window.addEventListener('keydown', onKeyDown, true);
		return () => window.removeEventListener('keydown', onKeyDown, true);
	}, [isOpen, onClose]);

	return (
		<div
			aria-hidden={!isOpen}
			style={{
				zIndex: 10040,
				opacity: isOpen ? 1 : 0,
				visibility: isOpen ? 'visible' : 'hidden',
				pointerEvents: isOpen ? 'auto' : 'none',
				transition:
					'opacity 200ms cubic-bezier(0.22, 1, 0.36, 1), visibility 0s linear ' +
					(isOpen ? '0s' : '220ms'),
			}}
			className="fixed inset-0 flex items-center justify-center p-4 bg-black/20"
			onClick={onClose}
		>
			<div
				ref={dialogRef}
				role={isOpen ? 'dialog' : undefined}
				aria-modal={isOpen ? true : undefined}
				aria-label={isOpen ? 'About This Mac' : undefined}
				onClick={e => e.stopPropagation()}
				style={{
					width: 348,
					transform: isOpen
						? 'translate3d(0, 0, 0) scale(1)'
						: 'translate3d(0, 8px, 0) scale(0.95)',
					transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
				}}
				className="relative rounded-2xl bg-[#f5f5f7]/95 dark:bg-[#242426]/95 backdrop-blur-2xl text-neutral-900 dark:text-neutral-100 border border-black/10 dark:border-white/15 shadow-[0_24px_64px_rgba(0,0,0,0.34)] overflow-hidden select-none"
			>
				{/* Authentic macOS About window top bar with red close button */}
				<div className="flex items-center gap-2 px-3.5 pt-3 pb-1">
					<button
						type="button"
						tabIndex={isOpen ? 0 : -1}
						onClick={onClose}
						aria-label="Close About This Mac"
						className="group w-3 h-3 rounded-full bg-[#ff5f57] border border-black/15 flex items-center justify-center active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ios-blue"
					>
						<svg
							aria-hidden="true"
							viewBox="0 0 8 8"
							className="w-1.5 h-1.5 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 text-[#4d0000] transition-opacity"
						>
							<path
								d="M1.5 1.5L6.5 6.5M6.5 1.5L1.5 6.5"
								stroke="currentColor"
								strokeWidth="1.4"
								strokeLinecap="round"
							/>
						</svg>
					</button>
					<span
						aria-hidden="true"
						className="w-3 h-3 rounded-full bg-black/10 dark:bg-white/15 border border-black/5 dark:border-white/10"
					/>
					<span
						aria-hidden="true"
						className="w-3 h-3 rounded-full bg-black/10 dark:bg-white/15 border border-black/5 dark:border-white/10"
					/>
				</div>

				{/* Laptop silhouette + OS title */}
				<div className="px-6 pt-3 pb-5 flex flex-col items-center text-center">
					<div className="mb-4 flex items-center justify-center" aria-hidden="true">
						<svg width="112" height="72" viewBox="0 0 112 72" fill="none">
							<defs>
								<linearGradient
									id="aboutMacBezel"
									x1="14"
									y1="6"
									x2="98"
									y2="60"
									gradientUnits="userSpaceOnUse"
								>
									<stop offset="0%" stopColor="#2c2c30" />
									<stop offset="100%" stopColor="#141416" />
								</linearGradient>
								<linearGradient
									id="aboutMacScreen"
									x1="18"
									y1="10"
									x2="94"
									y2="56"
									gradientUnits="userSpaceOnUse"
								>
									<stop offset="0%" stopColor="#1d4e89" />
									<stop offset="55%" stopColor="#2b7a9b" />
									<stop offset="100%" stopColor="#d96b43" />
								</linearGradient>
								<linearGradient
									id="aboutMacBase"
									x1="4"
									y1="62"
									x2="108"
									y2="62"
									gradientUnits="userSpaceOnUse"
								>
									<stop offset="0%" stopColor="#b9bdc4" />
									<stop offset="50%" stopColor="#e3e5ea" />
									<stop offset="100%" stopColor="#aeb3bc" />
								</linearGradient>
							</defs>
							<rect
								x="14"
								y="6"
								width="84"
								height="55"
								rx="6"
								fill="url(#aboutMacBezel)"
								stroke="rgba(255,255,255,0.2)"
								strokeWidth="1"
							/>
							<rect x="18" y="10" width="76" height="47" rx="3" fill="url(#aboutMacScreen)" />
							<path
								d="M18 45C36 33 58 31 94 40V54C94 55.6569 92.6569 57 91 57H21C19.3431 57 18 55.6569 18 54V45Z"
								fill="rgba(0,0,0,0.22)"
							/>
							<rect x="50" y="10" width="12" height="2.4" rx="1.2" fill="#141416" />
							<path
								d="M5 61H107C107.552 61 108 61.4477 108 62V63C108 64.6569 106.657 66 105 66H7C5.34315 66 4 64.6569 4 63V62C4 61.4477 4.44772 61 5 61Z"
								fill="url(#aboutMacBase)"
							/>
							<rect x="46" y="61" width="20" height="2" rx="1" fill="#8b909a" />
						</svg>
					</div>

					<h2 className="text-[22px] font-bold tracking-[-0.025em] leading-tight">iLmi</h2>
					<p className="mt-0.5 text-[12px] text-neutral-500 dark:text-neutral-400">
						Interactive macOS &amp; iOS Portfolio
					</p>

					{/* Apple-style aligned metadata & creator credits */}
					<dl className="mt-5 w-full space-y-1.5 text-[12px]">
						{CREDIT_ROWS.map(row => (
							<div
								key={row.label}
								style={{ gridTemplateColumns: '84px 1fr' }}
								className="grid gap-3 items-baseline"
							>
								<dt className="text-right font-medium text-neutral-500 dark:text-neutral-400">
									{row.label}
								</dt>
								<dd
									className={`text-left ${
										row.emphasize
											? 'font-semibold text-neutral-900 dark:text-white'
											: 'text-neutral-700 dark:text-neutral-200'
									}`}
								>
									{row.value}
								</dd>
							</div>
						))}
					</dl>

					<button
						ref={moreInfoBtnRef}
						type="button"
						tabIndex={isOpen ? 0 : -1}
						onClick={onMoreInfo}
						className="mt-5 px-4 py-1.5 rounded-md bg-black/5 hover:bg-black/10 dark:bg-white/10 dark:hover:bg-white/15 active:scale-[0.98] border border-black/10 dark:border-white/10 text-[12px] font-medium text-neutral-800 dark:text-neutral-100 shadow-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ios-blue"
					>
						More Info...
					</button>

					<p className="mt-4 text-[11px] leading-relaxed text-neutral-400 dark:text-neutral-500">
						Designed &amp; built by Zul Ilmi Ihsan
					</p>
				</div>
			</div>
		</div>
	);
}
