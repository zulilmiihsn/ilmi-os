'use client';

import { useEffect, useRef } from 'react';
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
	useRestoreFocus(isOpen, cityPickerRef);
	useFocusTrap(isOpen, cityPickerRef);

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

	if (!isOpen) return null;

	return (
		<div
			className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 @xl:bg-black/30"
			onClick={onClose}
		>
			<div
				ref={cityPickerRef}
				onClick={e => e.stopPropagation()}
				role="dialog"
				aria-modal="true"
				aria-label="Add city"
				className={`w-72 max-h-[70%] overflow-y-auto rounded-2xl bg-[#1c1c1e] text-white border border-white/12 shadow-2xl ${
					darkMode
						? '@xl:bg-[#1c1c1e] @xl:text-white @xl:border-white/10'
						: '@xl:bg-white @xl:text-black @xl:border-black/5'
				}`}
			>
				<div
					className={`px-4 py-3 border-b border-white/12 ${
						darkMode ? '@xl:border-white/10' : '@xl:border-black/5'
					}`}
				>
					<h2 className="text-base font-semibold text-center">Add City</h2>
				</div>
				{availableChoices.length === 0 ? (
					<p className="px-4 py-6 text-sm text-center text-[#8e8e93] @xl:text-gray-500">
						All cities already added
					</p>
				) : (
					availableChoices.map(choice => {
						const offset = zoneOffsetHours(choice.timezone);
						return (
							<button
								key={choice.timezone}
								type="button"
								onClick={() => onAddCity(choice.timezone)}
								className={`w-full px-4 py-3 flex items-center justify-between active:bg-white/10 transition-colors border-b last:border-b-0 border-white/12 ${
									darkMode
										? '@xl:active:bg-white/10 @xl:border-white/10'
										: '@xl:active:bg-black/5 @xl:border-black/5'
								}`}
							>
								<span className="text-[15px]">{choice.city}</span>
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
				<button
					type="button"
					autoFocus
					onClick={onClose}
					className={`w-full py-3 text-sm text-[#ff9f0a] font-semibold border-t border-white/12 active:bg-white/10 transition-colors ${
						darkMode
							? '@xl:border-white/10 @xl:active:bg-white/10'
							: '@xl:border-black/5 @xl:active:bg-black/5'
					}`}
				>
					Cancel
				</button>
			</div>
		</div>
	);
}
