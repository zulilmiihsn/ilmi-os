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
	const cancelBtnRef = useRef<HTMLButtonElement>(null);
	useRestoreFocus(isOpen, cityPickerRef);
	useFocusTrap(isOpen, cityPickerRef);

	useEffect(() => {
		if (!isOpen) return;
		cancelBtnRef.current?.focus();
	}, [isOpen]);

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
			className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 @xl:bg-black/30"
			onClick={onClose}
		>
			<div
				ref={cityPickerRef}
				onClick={e => e.stopPropagation()}
				role={isOpen ? 'dialog' : undefined}
				aria-modal={isOpen ? true : undefined}
				aria-label={isOpen ? 'Add city' : undefined}
				style={{
					transform: isOpen ? 'translate3d(0, 0, 0) scale(1)' : 'translate3d(0, 10px, 0) scale(0.95)',
					transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
				}}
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
								tabIndex={isOpen ? 0 : -1}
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
					ref={cancelBtnRef}
					type="button"
					tabIndex={isOpen ? 0 : -1}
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
