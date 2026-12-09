'use client';

import React, { useEffect, useRef } from 'react';

export interface MenuItem {
	label?: string;
	type?: 'separator' | 'item';
	action?: () => void;
	disabled?: boolean;
	shortcut?: string;
	checked?: boolean;
}

interface MenuDropdownProps {
	items: MenuItem[];
	isOpen: boolean;
	anchorLeft: number;
	onClose: () => void;
	onRestoreFocus?: () => void;
}

export default function MenuDropdown({
	items,
	isOpen,
	anchorLeft,
	onClose,
	onRestoreFocus,
}: MenuDropdownProps) {
	const menuRef = useRef<HTMLDivElement>(null);
	const previousFocusRef = useRef<Element | null>(null);
	const onCloseRef = useRef(onClose);
	const onRestoreFocusRef = useRef(onRestoreFocus);

	useEffect(() => {
		onCloseRef.current = onClose;
		onRestoreFocusRef.current = onRestoreFocus;
	}, [onClose, onRestoreFocus]);

	useEffect(() => {
		if (!isOpen) return;
		previousFocusRef.current = document.activeElement;

		function handleClickOutside(event: MouseEvent) {
			const target = event.target as Node | null;
			if (!target) return;
			if (menuRef.current?.contains(target)) return;
			if (target instanceof Element && target.closest('.macos-menubar button')) return;
			onCloseRef.current();
		}

		function handleKeyDown(event: KeyboardEvent) {
			if (event.key === 'Escape') {
				event.preventDefault();
				onCloseRef.current();
				if (onRestoreFocusRef.current) {
					onRestoreFocusRef.current();
				} else if (
					previousFocusRef.current instanceof HTMLElement &&
					previousFocusRef.current.isConnected
				) {
					previousFocusRef.current.focus({ preventScroll: true });
				}
				return;
			}
			if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
			const root = menuRef.current;
			if (!root) return;
			const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
			if (buttons.length === 0) return;
			event.preventDefault();
			const activeEl = document.activeElement;
			const currentIdx = buttons.findIndex(btn => btn === activeEl);
			let nextIdx: number;
			if (event.key === 'ArrowDown') {
				nextIdx = currentIdx < 0 ? 0 : (currentIdx + 1) % buttons.length;
			} else {
				nextIdx =
					currentIdx < 0 ? buttons.length - 1 : (currentIdx - 1 + buttons.length) % buttons.length;
			}
			buttons[nextIdx]?.focus();
		}

		document.addEventListener('mousedown', handleClickOutside);
		document.addEventListener('keydown', handleKeyDown);
		return () => {
			document.removeEventListener('mousedown', handleClickOutside);
			document.removeEventListener('keydown', handleKeyDown);
		};
	}, [isOpen]);

	return (
		<div
			ref={menuRef}
			data-menubar-popover="true"
			role={isOpen ? 'menu' : undefined}
			aria-hidden={!isOpen}
			className={`fixed top-[32px] min-w-[220px] py-1.5 z-[9999] rounded-xl bg-white/72 dark:bg-[#1e1e20]/74 text-gray-900 dark:text-gray-100 border border-black/10 dark:border-white/15 backdrop-blur-2xl saturate-150 shadow-[0_18px_48px_rgba(0,0,0,0.24)] dark:shadow-[0_18px_48px_rgba(0,0,0,0.45)] overflow-hidden origin-top-left select-none ${
				isOpen ? 'animate-in fade-in zoom-in-95 duration-150' : ''
			}`}
			style={{
				left: `${anchorLeft}px`,
				opacity: isOpen ? 1 : 0,
				transform: isOpen ? 'translate3d(0, 0, 0) scale(1)' : 'translate3d(0, -4px, 0) scale(0.96)',
				visibility: isOpen ? 'visible' : 'hidden',
				pointerEvents: isOpen ? 'auto' : 'none',
				transition:
					'opacity 150ms cubic-bezier(0.22, 1, 0.36, 1), transform 170ms cubic-bezier(0.22, 1, 0.36, 1), visibility 0s linear ' +
					(isOpen ? '0s' : '170ms'),
			}}
		>
			{items.map((item, index) => {
				if (item.type === 'separator') {
					return (
						<div
							key={index}
							role="separator"
							className="h-[1px] bg-black/10 dark:bg-white/15 my-1 rounded-full mx-3"
						/>
					);
				}

				return (
					<button
						key={index}
						type="button"
						role="menuitem"
						className="w-full text-left flex items-center justify-between px-3 py-1 text-[13px] leading-none hover:bg-ios-blue hover:text-white focus:bg-ios-blue focus:text-white focus:outline-none transition-colors rounded-[5px] mx-1 mb-[1px] cursor-default disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-inherit"
						onClick={e => {
							e.stopPropagation();
							if (!item.disabled && item.action) {
								item.action();
								onClose();
							}
						}}
						tabIndex={isOpen ? 0 : -1}
						disabled={item.disabled}
						style={{ width: 'calc(100% - 8px)' }}
					>
						<span className={`truncate ${item.checked ? 'font-medium' : ''}`}>{item.label}</span>
						{item.shortcut && (
							<span className="opacity-60 ml-4 text-[11px] tracking-wide pointer-events-none">
								{item.shortcut}
							</span>
						)}
					</button>
				);
			})}
		</div>
	);
}
