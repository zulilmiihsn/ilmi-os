'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent, type RefObject } from 'react';
import { Check, List } from 'lucide-react';
import { REMINDER_COLORS, REMINDER_COLOR_HEX, type ReminderColor } from './remindersStorage';

export interface AddListModalProps {
	darkMode: boolean;
	dialogRef: RefObject<HTMLDivElement>;
	nameInputRef: RefObject<HTMLInputElement>;
	newListName: string;
	newListColor: ReminderColor;
	errorMessage: string | null;
	onChangeName: (value: string) => void;
	onChangeColor: (color: ReminderColor) => void;
	onClose: () => void;
	onSubmit: (event: FormEvent) => void;
}

export function AddListModal({
	darkMode,
	dialogRef,
	nameInputRef,
	newListName,
	newListColor,
	errorMessage,
	onChangeName,
	onChangeColor,
	onClose,
	onSubmit,
}: AddListModalProps) {
	const [closing, setClosing] = useState(false);
	const closingRef = useRef(false);
	const closeTimerRef = useRef<number | null>(null);

	const requestClose = useCallback(() => {
		if (closingRef.current) return;
		closingRef.current = true;
		setClosing(true);
		closeTimerRef.current = window.setTimeout(() => {
			closeTimerRef.current = null;
			onClose();
		}, 190);
	}, [onClose]);

	useEffect(() => {
		const frame = window.requestAnimationFrame(() => {
			nameInputRef.current?.focus();
		});
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				event.preventDefault();
				event.stopPropagation();
				requestClose();
			}
		};
		document.addEventListener('keydown', handleKeyDown);
		return () => {
			window.cancelAnimationFrame(frame);
			document.removeEventListener('keydown', handleKeyDown);
			if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
		};
	}, [nameInputRef, requestClose]);

	return (
		<div
			className={`${closing ? 'motion-smooth-fade-out pointer-events-none' : 'motion-smooth-fade'} absolute inset-0 z-50 flex items-end @xl:items-center justify-center bg-black/45 backdrop-blur-[2px] p-0 @xl:p-4`}
			onClick={e => {
				if (e.target === e.currentTarget) {
					requestClose();
				}
			}}
		>
			<div
				ref={dialogRef}
				role="dialog"
				aria-modal="true"
				aria-label="New List"
				className={`${closing ? 'motion-smooth-sheet-exit' : 'motion-smooth-sheet'} w-full @xl:max-w-[320px] rounded-t-[26px] @xl:rounded-2xl pb-[max(env(safe-area-inset-bottom),1.5rem)] @xl:p-5 shadow-2xl border-t @xl:border overflow-hidden ${
					darkMode
						? 'bg-[#1c1c1e] @xl:bg-[#252528] border-white/15 text-[#f5f5f7]'
						: 'bg-[#f2f2f7] @xl:bg-white border-black/10 text-[#1d1d1f]'
				}`}
			>
				{/* Mobile grabber */}
				<div
					aria-hidden="true"
					className="@xl:hidden w-9 h-1 rounded-full bg-black/20 dark:bg-white/25 mx-auto mt-2.5"
				/>

				<form onSubmit={onSubmit}>
					{/* Mobile iOS Sheet Top Bar */}
					<div
						className={`flex @xl:hidden items-center justify-between px-4 pt-2 pb-3 border-b ${
							darkMode ? 'border-white/10' : 'border-black/8'
						}`}
					>
						<button
							type="button"
							onClick={requestClose}
							className="text-[17px] text-ios-blue font-normal active:opacity-50 transition-opacity"
						>
							Cancel
						</button>
						<h2 className="text-[17px] font-semibold">New List</h2>
						<button
							type="submit"
							disabled={newListName.trim().length === 0}
							className="text-[17px] text-ios-blue font-semibold active:opacity-50 transition-opacity disabled:opacity-40"
						>
							Done
						</button>
					</div>

					{/* Desktop Header */}
					<h2 className="hidden @xl:block text-base font-bold text-center mb-4">New List</h2>

					<div className="p-4 pb-6 @xl:p-0 space-y-4">
						{errorMessage && (
							<div
								role="alert"
								className="px-3 py-2 text-xs rounded-lg bg-red-500/15 text-red-600 dark:text-red-400"
							>
								{errorMessage}
							</div>
						)}

						<div className="flex justify-center">
							<span
								style={{
									backgroundColor: darkMode
										? REMINDER_COLOR_HEX[newListColor].dark
										: REMINDER_COLOR_HEX[newListColor].light,
								}}
								className="w-16 h-16 @xl:w-14 @xl:h-14 rounded-full text-white flex items-center justify-center shadow-md transition-colors"
							>
								<List aria-hidden="true" size={28} strokeWidth={2.2} className="@xl:w-6 @xl:h-6" />
							</span>
						</div>

						<input
							ref={nameInputRef}
							type="text"
							value={newListName}
							onChange={e => onChangeName(e.target.value)}
							placeholder="List Name"
							aria-label="List name"
							maxLength={40}
							required
							className={`w-full min-h-[44px] @xl:min-h-0 rounded-xl @xl:rounded-lg px-3.5 @xl:px-3 py-2.5 @xl:py-2 text-[16px] @xl:text-sm text-center font-medium border outline-none ${
								darkMode
									? 'bg-[#2c2c2e] @xl:bg-[#1c1c1e] border-white/10 @xl:border-white/15 text-[#f5f5f7] placeholder:text-[#8e8e93]'
									: 'bg-white @xl:bg-[#f5f5f7] border-black/8 @xl:border-black/10 text-[#1d1d1f] placeholder:text-[#8e8e93]'
							}`}
						/>

						<div
							role="group"
							aria-label="List color"
							className="grid grid-cols-4 gap-3 @xl:gap-2.5 justify-items-center py-1"
						>
							{REMINDER_COLORS.map(colorKey => {
								const swatch = REMINDER_COLOR_HEX[colorKey];
								const isSelected = newListColor === colorKey;
								return (
									<button
										key={colorKey}
										type="button"
										onClick={() => onChangeColor(colorKey)}
										aria-pressed={isSelected}
										aria-label={swatch.label}
										style={{
											backgroundColor: darkMode ? swatch.dark : swatch.light,
										}}
										className={`w-9 h-9 @xl:w-8 @xl:h-8 rounded-full transition-transform active:scale-90 flex items-center justify-center ${
											isSelected
												? 'ring-2 ring-offset-2 ring-ios-blue dark:ring-offset-[#1c1c1e] dark:@xl:ring-offset-[#252528] scale-105'
												: ''
										}`}
									>
										{isSelected && (
											<Check aria-hidden="true" size={14} strokeWidth={3} className="text-white" />
										)}
									</button>
								);
							})}
						</div>

						{/* Desktop Action Buttons */}
						<div className="hidden @xl:flex items-center justify-end gap-2 pt-2">
							<button
								type="button"
								onClick={requestClose}
								className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
									darkMode
										? 'bg-white/[0.08] text-[#c7c7cc] hover:bg-white/[0.14]'
										: 'bg-black/[0.06] text-[#48484a] hover:bg-black/[0.1]'
								}`}
							>
								Cancel
							</button>
							<button
								type="submit"
								disabled={newListName.trim().length === 0}
								className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-ios-blue text-white disabled:opacity-40 transition-transform active:scale-[0.98]"
							>
								Create List
							</button>
						</div>
					</div>
				</form>
			</div>
		</div>
	);
}
