'use client';

import { memo } from 'react';
import { Delete, History, Sigma, X } from 'lucide-react';
import { useSettingsStore } from '@/stores/settings';
import { triggerHaptic } from '@/utils/haptic';
import { useCalculator } from './useCalculator';
import { ScientificPad } from './ScientificPad';
import { DesktopHistorySidebar, MobileHistorySheet } from './HistoryPanel';

function Calculator() {
	const darkMode = useSettingsStore(s => s.darkMode);
	const {
		rootRef,
		display,
		formattedDisplay,
		operation,
		calculationHistory,
		angleMode,
		history,
		storageError,
		setStorageError,
		mobileHistoryOpen,
		setMobileHistoryOpen,
		mobileScientific,
		setMobileScientific,
		inputNumber,
		inputOperation,
		performCalculation,
		applyUnaryScientific,
		insertConstant,
		toggleAngleMode,
		recallHistoryEntry,
		clearHistory,
		clear,
		handlePercentage,
		handlePlusMinus,
		backspace,
	} = useCalculator();

	// Authentic iOS 18 dark keypad on mobile (< @xl); theme-aware macOS keypad on desktop (@xl+)
	const btnBase = `${
		mobileScientific ? 'h-12' : 'aspect-square'
	} @xl:aspect-auto @xl:h-12 @3xl:h-14 rounded-full flex items-center justify-center font-normal leading-none @xl:font-medium select-none active:scale-95 @xl:active:scale-[0.96] transition-[transform,background-color,color,filter] duration-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] @xl:shadow-xs`;
	const btnNumber = darkMode
		? `${mobileScientific ? 'text-[24px]' : 'text-[34px]'} @xl:text-lg @3xl:text-xl bg-[#333333] text-white active:bg-[#555555] @xl:bg-[#2c2c2e]/90 @xl:border @xl:border-white/10 @xl:hover:bg-[#3a3a3d] @xl:active:bg-white/30`
		: `${mobileScientific ? 'text-[24px]' : 'text-[34px]'} @xl:text-lg @3xl:text-xl bg-[#333333] text-white active:bg-[#555555] @xl:bg-white @xl:text-black @xl:border @xl:border-black/5 @xl:hover:bg-gray-50 @xl:active:bg-gray-200`;
	const btnFunction = darkMode
		? `${mobileScientific ? 'text-[20px]' : 'text-[28px]'} @xl:text-lg @3xl:text-xl bg-[#5c5c5f] text-white active:bg-[#7c7c80] @xl:bg-[#505054]/80 @xl:border @xl:border-white/15 @xl:hover:bg-[#606066] @xl:active:bg-white/40`
		: `${mobileScientific ? 'text-[20px]' : 'text-[28px]'} @xl:text-lg @3xl:text-xl bg-[#5c5c5f] text-white active:bg-[#7c7c80] @xl:bg-[#d2d2d7]/80 @xl:text-black @xl:border @xl:border-black/5 @xl:hover:bg-[#c8c8ce] @xl:active:bg-gray-300`;
	const btnOperator = `${mobileScientific ? 'text-[26px]' : 'text-[36px]'} @xl:text-lg @3xl:text-xl bg-[#ff9f0a] text-white active:bg-[#ffb84d] shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] @xl:shadow-xs @xl:border @xl:border-white/20 @xl:hover:brightness-105 @xl:active:brightness-110 @xl:active:bg-[#ff9f0a]`;
	const btnOperatorActive = darkMode
		? `${mobileScientific ? 'text-[26px]' : 'text-[36px]'} @xl:text-lg @3xl:text-xl bg-white text-[#ff9f0a] @xl:border @xl:border-white/30`
		: `${mobileScientific ? 'text-[26px]' : 'text-[36px]'} @xl:text-lg @3xl:text-xl bg-white text-[#ff9f0a] @xl:ring-2 @xl:ring-ios-orange @xl:bg-ios-orange/15 @xl:text-ios-orange`;
	const displaySizeClass =
		formattedDisplay.length > 14
			? 'text-[2rem]'
			: formattedDisplay.length > 8
				? 'text-[2.5rem] @xl:text-[2.25rem]'
				: formattedDisplay.length > 5
					? 'text-[3.5rem] @xl:text-[3rem]'
					: 'text-[4.5rem] @xl:text-[3.75rem]';

	return (
		<div
			ref={rootRef}
			className="calculator-app @container w-full h-full overflow-hidden select-none font-sans"
		>
			<div
				className={`relative flex flex-col @xl:flex-row w-full h-full overflow-hidden bg-black text-white ${
					darkMode ? '@xl:bg-[#1e1e20] @xl:text-white' : '@xl:bg-[#ececef] @xl:text-black'
				}`}
			>
				{/* Left History Sidebar (@2xl+) */}
				<DesktopHistorySidebar
					darkMode={darkMode}
					history={history}
					onRecall={recallHistoryEntry}
					onClear={clearHistory}
				/>

				{/* Main Calculator Area */}
				<div className="flex-1 min-w-0 flex flex-col justify-between @xl:justify-center @xl:items-center overflow-y-auto px-4 pt-3 pb-[max(env(safe-area-inset-bottom),2rem)] @xl:p-6 @2xl:p-8">
					{/* Mobile Top Controls: History + Scientific Mode Toggle */}
					<div className="@xl:hidden flex items-center justify-between w-full max-w-[360px] mx-auto pb-2 shrink-0">
						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								setMobileHistoryOpen(true);
							}}
							aria-label="Open calculation history"
							className="ios-glass-circle-dark w-10 h-10 rounded-full flex items-center justify-center text-[#ff9f0a] transition active:scale-[0.94]"
						>
							<History className="w-4.5 h-4.5" aria-hidden="true" />
						</button>

						<button
							type="button"
							onClick={() => {
								triggerHaptic('light');
								setMobileScientific(prev => !prev);
							}}
							aria-label={
								mobileScientific ? 'Switch to basic calculator' : 'Switch to scientific calculator'
							}
							aria-pressed={mobileScientific}
							className={`ios-glass-pill-dark inline-flex items-center gap-1.5 h-10 rounded-full px-3.5 text-[12px] font-semibold transition active:scale-[0.95] ${
								mobileScientific ? 'text-[#ff9f0a]' : 'text-white/90'
							}`}
						>
							<Sigma className="w-3.5 h-3.5" aria-hidden="true" />
							<span>{mobileScientific ? 'Basic' : 'Scientific'}</span>
						</button>
					</div>

					<div className="flex flex-col flex-1 @xl:flex-initial justify-end w-full max-w-[360px] @xl:max-w-[680px] mx-auto pb-6 @xl:pb-0">
						{storageError && (
							<div
								role="alert"
								className={`mb-2 px-3 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 border ${
									darkMode
										? 'bg-red-500/15 border-red-500/25 text-red-300'
										: 'bg-red-500/15 border-red-500/25 text-red-300 @xl:text-red-700'
								}`}
							>
								<span className="truncate">{storageError}</span>
								<button
									type="button"
									onClick={() => setStorageError(null)}
									aria-label="Dismiss storage alert"
									className="p-0.5 rounded hover:bg-red-500/20 transition-colors shrink-0"
								>
									<X className="w-3.5 h-3.5" aria-hidden="true" />
								</button>
							</div>
						)}
						{/* Display Area */}
						<div className="flex-1 @xl:flex-initial min-h-[72px] @xl:min-h-[96px] flex flex-col justify-end items-end px-3 @xl:px-2 mb-4 @xl:mb-5 w-full">
							<div className="flex items-center justify-between w-full mb-1 min-h-[24px]">
								<span
									className={`${
										mobileScientific ? 'inline-flex' : 'hidden'
									} @xl:inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold uppercase tracking-wider ${
										darkMode
											? 'bg-white/10 text-white/70'
											: 'bg-white/10 text-white/70 @xl:bg-black/10 @xl:text-black/65'
									}`}
								>
									{angleMode}
								</span>
								{calculationHistory && (
									<div
										className={`ml-auto text-lg font-normal tracking-tight tabular-nums truncate text-[#8e8e93] ${
											darkMode ? '@xl:text-gray-400' : '@xl:text-gray-500'
										}`}
									>
										{calculationHistory}
									</div>
								)}
							</div>
							<div
								className={`text-right font-light tracking-tighter leading-none overflow-x-auto w-full scrollbar-hide tabular-nums ${displaySizeClass}`}
							>
								{formattedDisplay}
							</div>
						</div>

						{/* Keypad Container: 4-col compact (or sci+std when toggled), 8-col wide */}
						<div className="w-full shrink-0 flex flex-col gap-2.5 @xl:grid @xl:grid-cols-2 @xl:gap-2 @3xl:gap-3">
							{/* Scientific Pad (desktop always visible, mobile toggleable) */}
							<ScientificPad
								darkMode={darkMode}
								mobileScientific={mobileScientific}
								operation={operation}
								angleMode={angleMode}
								applyUnaryScientific={applyUnaryScientific}
								inputOperation={inputOperation}
								toggleAngleMode={toggleAngleMode}
								insertConstant={insertConstant}
							/>

							{/* Standard 4-Col Keypad Grid */}
							<div className="grid grid-cols-4 gap-3 @xl:gap-1.5 @3xl:gap-2.5 w-full">
								{/* Row 1 */}
								<button
									type="button"
									className={`${btnBase} ${btnFunction}`}
									onClick={backspace}
									aria-label="Backspace"
								>
									<Delete
										aria-hidden="true"
										className="w-7 h-7 @xl:w-5 @xl:h-5"
										strokeWidth={1.75}
									/>
								</button>
								<button
									type="button"
									className={`${btnBase} ${btnFunction}`}
									onClick={clear}
									aria-label={display !== '0' ? 'Clear' : 'All clear'}
								>
									{display !== '0' ? 'C' : 'AC'}
								</button>
								<button
									type="button"
									className={`${btnBase} ${btnFunction}`}
									onClick={handlePercentage}
									aria-label="Percent"
								>
									%
								</button>
								<button
									type="button"
									className={`${btnBase} ${operation === '/' ? btnOperatorActive : btnOperator}`}
									onClick={() => inputOperation('/')}
									aria-label="Divide"
									aria-pressed={operation === '/'}
								>
									÷
								</button>

								{/* Row 2 */}
								<button
									type="button"
									className={`${btnBase} ${btnNumber}`}
									onClick={() => inputNumber('7')}
								>
									7
								</button>
								<button
									type="button"
									className={`${btnBase} ${btnNumber}`}
									onClick={() => inputNumber('8')}
								>
									8
								</button>
								<button
									type="button"
									className={`${btnBase} ${btnNumber}`}
									onClick={() => inputNumber('9')}
								>
									9
								</button>
								<button
									type="button"
									className={`${btnBase} ${operation === '*' ? btnOperatorActive : btnOperator}`}
									onClick={() => inputOperation('*')}
									aria-label="Multiply"
									aria-pressed={operation === '*'}
								>
									×
								</button>

								{/* Row 3 */}
								<button
									type="button"
									className={`${btnBase} ${btnNumber}`}
									onClick={() => inputNumber('4')}
								>
									4
								</button>
								<button
									type="button"
									className={`${btnBase} ${btnNumber}`}
									onClick={() => inputNumber('5')}
								>
									5
								</button>
								<button
									type="button"
									className={`${btnBase} ${btnNumber}`}
									onClick={() => inputNumber('6')}
								>
									6
								</button>
								<button
									type="button"
									className={`${btnBase} ${operation === '-' ? btnOperatorActive : btnOperator}`}
									onClick={() => inputOperation('-')}
									aria-label="Subtract"
									aria-pressed={operation === '-'}
								>
									−
								</button>

								{/* Row 4 */}
								<button
									type="button"
									className={`${btnBase} ${btnNumber}`}
									onClick={() => inputNumber('1')}
								>
									1
								</button>
								<button
									type="button"
									className={`${btnBase} ${btnNumber}`}
									onClick={() => inputNumber('2')}
								>
									2
								</button>
								<button
									type="button"
									className={`${btnBase} ${btnNumber}`}
									onClick={() => inputNumber('3')}
								>
									3
								</button>
								<button
									type="button"
									className={`${btnBase} ${operation === '+' ? btnOperatorActive : btnOperator}`}
									onClick={() => inputOperation('+')}
									aria-label="Add"
									aria-pressed={operation === '+'}
								>
									+
								</button>

								{/* Row 5 */}
								<button
									type="button"
									className={`${btnBase} ${btnNumber}`}
									onClick={handlePlusMinus}
									aria-label="Toggle sign"
								>
									±
								</button>
								<button
									type="button"
									className={`${btnBase} ${btnNumber}`}
									onClick={() => inputNumber('0')}
								>
									0
								</button>
								<button
									type="button"
									className={`${btnBase} ${btnNumber}`}
									onClick={() => inputNumber('.')}
									aria-label="Decimal point"
								>
									.
								</button>
								<button
									type="button"
									className={`${btnBase} ${btnOperator}`}
									onClick={performCalculation}
									aria-label="Equals"
								>
									=
								</button>
							</div>
						</div>
					</div>
				</div>

				{/* Mobile Slide-Over History Sheet */}
				<MobileHistorySheet
					open={mobileHistoryOpen}
					history={history}
					onRecall={recallHistoryEntry}
					onClear={clearHistory}
					onClose={() => setMobileHistoryOpen(false)}
				/>
			</div>
		</div>
	);
}

export default memo(Calculator);
