'use client';

import { useRef } from 'react';
import { History, X } from 'lucide-react';
import { useFocusTrap, useRestoreFocus } from '@/utils/hooks';
import { formatCalcNumber, type CalcHistoryEntry } from './calculate';

export interface DesktopHistorySidebarProps {
	darkMode: boolean;
	history: CalcHistoryEntry[];
	onRecall: (entry: CalcHistoryEntry) => void;
	onClear: () => void;
}

export function DesktopHistorySidebar({
	darkMode,
	history,
	onRecall,
	onClear,
}: DesktopHistorySidebarProps) {
	return (
		<aside
			aria-label="Calculation history"
			className={`hidden @2xl:flex w-[250px] shrink-0 flex-col border-r ${
				darkMode ? 'border-white/10 bg-[#161618]' : 'border-black/10 bg-[#e4e4e9]'
			}`}
		>
			<div
				className={`flex items-center justify-between px-4 py-3.5 border-b ${
					darkMode ? 'border-white/10' : 'border-black/10'
				}`}
			>
				<h2
					className={`text-sm font-semibold tracking-tight ${
						darkMode ? 'text-white/90' : 'text-black/85'
					}`}
				>
					History
				</h2>
				{history.length > 0 && (
					<button
						type="button"
						onClick={onClear}
						className={`text-xs font-medium px-2 py-0.5 rounded-md transition-colors active:scale-[0.96] ${
							darkMode ? 'text-[#ff9f0a] hover:bg-white/10' : 'text-ios-orange hover:bg-black/5'
						}`}
					>
						Clear
					</button>
				)}
			</div>

			<div className="flex-1 overflow-y-auto px-2.5 py-2">
				{history.length === 0 ? (
					<div className="h-full flex items-center justify-center px-4 text-center">
						<p className={`text-sm ${darkMode ? 'text-white/40' : 'text-black/45'}`}>
							No calculations yet
						</p>
					</div>
				) : (
					<ul className="flex flex-col gap-1">
						{history.map(entry => (
							<li key={entry.id}>
								<button
									type="button"
									onClick={() => onRecall(entry)}
									className={`w-full text-right px-3 py-2.5 rounded-xl transition-colors active:scale-[0.98] ${
										darkMode ? 'hover:bg-white/[0.07]' : 'hover:bg-black/[0.05]'
									}`}
								>
									<div
										className={`text-xs truncate tabular-nums ${
											darkMode ? 'text-white/45' : 'text-black/50'
										}`}
									>
										{entry.expression}
									</div>
									<div
										className={`text-lg font-medium truncate tabular-nums mt-0.5 ${
											darkMode ? 'text-white' : 'text-black'
										}`}
									>
										{formatCalcNumber(entry.result)}
									</div>
								</button>
							</li>
						))}
					</ul>
				)}
			</div>
		</aside>
	);
}

export interface MobileHistorySheetProps {
	open: boolean;
	history: CalcHistoryEntry[];
	onRecall: (entry: CalcHistoryEntry) => void;
	onClear: () => void;
	onClose: () => void;
}

export function MobileHistorySheet({
	open,
	history,
	onRecall,
	onClear,
	onClose,
}: MobileHistorySheetProps) {
	const historySheetRef = useRef<HTMLDivElement>(null);
	useFocusTrap(open, historySheetRef);
	useRestoreFocus(open, historySheetRef);

	if (!open) return null;

	return (
		<div
			className="motion-smooth-fade @xl:hidden absolute inset-0 z-40 flex bg-black/55 backdrop-blur-sm"
			onClick={onClose}
		>
			<div
				ref={historySheetRef}
				role="dialog"
				aria-modal="true"
				aria-label="Calculation history"
				onClick={e => e.stopPropagation()}
				className="motion-smooth-sheet w-[82%] max-w-[300px] h-full flex flex-col bg-[#1c1c1e]/95 backdrop-blur-2xl border-r border-white/15 text-white shadow-2xl"
			>
				<div className="flex items-center justify-between px-4 py-3.5 border-b border-white/10">
					<h2 className="text-[17px] font-semibold tracking-tight text-white">History</h2>
					<div className="flex items-center gap-2">
						{history.length > 0 && (
							<button
								type="button"
								onClick={onClear}
								className="text-[13px] font-semibold px-2.5 py-1 rounded-full text-[#ff9f0a] hover:bg-white/10 transition active:scale-[0.95]"
							>
								Clear
							</button>
						)}
						<button
							type="button"
							onClick={onClose}
							aria-label="Close history"
							className="ios-glass-circle-dark w-8 h-8 rounded-full flex items-center justify-center text-white transition active:scale-[0.94]"
						>
							<X className="w-4 h-4" aria-hidden="true" />
						</button>
					</div>
				</div>

				<div className="flex-1 overflow-y-auto px-3 py-2.5 pb-safe ios-floating-dock-inset">
					{history.length === 0 ? (
						<div className="h-full flex flex-col items-center justify-center px-4 text-center gap-2">
							<History className="w-7 h-7 text-white/25" aria-hidden="true" />
							<p className="text-[14px] text-white/50">No calculations yet</p>
						</div>
					) : (
						<ul className="flex flex-col gap-1.5">
							{history.map(entry => (
								<li key={entry.id}>
									<button
										type="button"
										onClick={() => {
											onRecall(entry);
											onClose();
										}}
										className="w-full text-right px-3.5 py-2.5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.07] transition active:scale-[0.98]"
									>
										<div className="text-[12px] truncate tabular-nums text-white/55">
											{entry.expression}
										</div>
										<div className="text-[20px] font-medium truncate tabular-nums mt-0.5 text-white">
											{formatCalcNumber(entry.result)}
										</div>
									</button>
								</li>
							))}
						</ul>
					)}
				</div>
			</div>
		</div>
	);
}
