'use client';

import { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { useFocusTrap } from '../../../utils/hooks/useFocusTrap';
import { useRestoreFocus } from '../../../utils/hooks/useRestoreFocus';
import { zoneOffsetHours } from './clockUtils';

interface CityPickerModalProps {
	isOpen: boolean;
	availableChoices: { city: string; timezone: string }[];
	darkMode?: boolean;
	onClose: () => void;
	onAddCity: (timezone: string) => void;
}

export default function CityPickerModal({
	isOpen,
	availableChoices,
	darkMode = false,
	onClose,
	onAddCity,
}: CityPickerModalProps) {
	const cityPickerRef = useRef<HTMLDivElement>(null);
	const cancelBtnRef = useRef<HTMLButtonElement>(null);
	const [query, setQuery] = useState('');
	useRestoreFocus(isOpen, cityPickerRef);
	useFocusTrap(isOpen, cityPickerRef);

	useEffect(() => {
		if (!isOpen) {
			setQuery('');
			return;
		}
		cancelBtnRef.current?.focus();
	}, [isOpen]);

	const filteredChoices = query.trim()
		? availableChoices.filter(c => c.city.toLowerCase().includes(query.trim().toLowerCase()))
		: availableChoices;

	useEffect(() => {
		if (!isOpen) return;
		const handleKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				e.stopPropagation();
				onClose();
			}
		};
		document.addEventListener('keydown', handleKeyDown);
		return () => document.removeEventListener('keydown', handleKeyDown);
	}, [isOpen, onClose]);

	return (
		<div
			aria-hidden={!isOpen}
			style={{
				opacity: isOpen ? 1 : 0,
				visibility: isOpen ? 'visible' : 'hidden',
				pointerEvents: isOpen ? 'auto' : 'none',
				transition:
					'opacity 200ms cubic-bezier(0.22, 1, 0.36, 1), visibility 0s linear ' +
					(isOpen ? '0s' : '220ms'),
			}}
			className="absolute inset-0 z-50 flex items-end @xl:items-center justify-center bg-black/60 @xl:bg-black/35 backdrop-blur-xs"
			onClick={onClose}
		>
			<div
				ref={cityPickerRef}
				onClick={e => e.stopPropagation()}
				role={isOpen ? 'dialog' : undefined}
				aria-modal={isOpen ? true : undefined}
				aria-label={isOpen ? 'Add city' : undefined}
				style={{
					transform: isOpen ? 'translate3d(0, 0, 0) scale(1)' : 'translate3d(0, 18px, 0) scale(0.97)',
					transition: 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)',
				}}
				className={`w-full @xl:w-80 max-h-[82%] @xl:max-h-[70%] flex flex-col overflow-hidden rounded-t-[26px] @xl:rounded-2xl bg-[#1c1c1e]/95 backdrop-blur-2xl text-white border-t @xl:border border-white/15 shadow-2xl pb-[max(env(safe-area-inset-bottom),1.5rem)] @xl:pb-0 ${
					darkMode
						? '@xl:bg-[#1c1c1e] @xl:text-white @xl:border-white/10'
						: '@xl:bg-white @xl:text-black @xl:border-black/5'
				}`}
			>
				<div className="pt-2 pb-0.5 flex justify-center @xl:hidden shrink-0">
					<span className="w-9 h-1 rounded-full bg-white/25 block" />
				</div>
				<div
					className={`px-4 pt-2 pb-3 border-b border-white/12 space-y-2.5 shrink-0 ${
						darkMode ? '@xl:border-white/10' : '@xl:border-black/5'
					}`}
				>
					<div className="relative flex items-center justify-center">
						<h2 className="text-[17px] @xl:text-base font-semibold text-center">Choose a City</h2>
						<button
							ref={cancelBtnRef}
							type="button"
							tabIndex={isOpen ? 0 : -1}
							onClick={onClose}
							className="absolute right-0 text-[15px] text-[#ff9f0a] font-medium active:opacity-60 transition-opacity"
						>
							Cancel
						</button>
					</div>
					<div className="relative">
						<Search
							aria-hidden="true"
							size={15}
							className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8e8e93] pointer-events-none"
						/>
						<input
							type="search"
							tabIndex={isOpen ? 0 : -1}
							value={query}
							onChange={e => setQuery(e.target.value)}
							placeholder="Search"
							aria-label="Search cities"
							className="w-full h-9 pl-9 pr-3 rounded-[10px] bg-white/12 @xl:bg-black/6 dark:@xl:bg-white/10 text-[16px] @xl:text-sm placeholder-[#8e8e93] outline-none appearance-none [&::-webkit-search-cancel-button]:hidden"
						/>
					</div>
				</div>
				<div className="flex-1 overflow-y-auto">
					{filteredChoices.length === 0 ? (
						<p className="px-4 py-8 text-sm text-center text-[#8e8e93] @xl:text-gray-500">
							{availableChoices.length === 0 ? 'All cities already added' : 'No matching cities'}
						</p>
					) : (
						filteredChoices.map(choice => {
							const offset = zoneOffsetHours(choice.timezone);
							return (
								<button
									key={choice.timezone}
									type="button"
									tabIndex={isOpen ? 0 : -1}
									onClick={() => onAddCity(choice.timezone)}
									className={`w-full px-4 py-3 flex items-center justify-between active:bg-white/10 transition-colors border-b last:border-b-0 border-white/12 ${
										darkMode
											? '@xl:active:bg-white/10 @xl:border-white/10'
											: '@xl:active:bg-black/5 @xl:border-black/5'
									}`}
								>
									<span className="text-[16px] @xl:text-[15px]">{choice.city}</span>
									<span
										className={`text-xs text-[#8e8e93] ${
											darkMode ? '@xl:text-gray-400' : '@xl:text-gray-500'
										}`}
									>
										GMT{offset >= 0 ? `+${offset}` : offset}
									</span>
								</button>
							);
						})
					)}
				</div>
			</div>
		</div>
	);
}
