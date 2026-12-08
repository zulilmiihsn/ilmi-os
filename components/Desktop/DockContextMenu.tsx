'use client';

import { memo, useEffect, useRef } from 'react';
import type { AppMetadata } from '@/types';
import { getMacosDisplayName } from './LaunchpadOverlay';

export type DockContextMenuState =
	| {
			kind: 'app';
			app: AppMetadata;
			anchorX: number;
			bottomOffset: number;
	  }
	| {
			kind: 'trash';
			anchorX: number;
			bottomOffset: number;
	  };

interface DockContextMenuProps {
	contextMenu: DockContextMenuState;
	trashCount: number;
	isRunning: boolean;
	canPin: boolean;
	canUnpin: boolean;
	onClose: () => void;
	onOpenTrash: () => void;
	onEmptyTrash: () => void;
	onShowApp: (app: AppMetadata) => void;
	onOpenApp: (app: AppMetadata) => void;
	onHideApp: (appId: string) => void;
	onPinApp: (appId: string) => void;
	onUnpinApp: (appId: string) => void;
	onQuitApp: (appId: string) => void;
}

const MENU_ITEM_CLASS =
	'w-[calc(100%-0.5rem)] text-left px-3 py-1.5 mx-1 rounded-md cursor-default text-gray-900 dark:text-gray-100 hover:bg-ios-blue hover:text-white transition-colors duration-75';

const MENU_DIVIDER_CLASS = 'h-px my-1 mx-2.5 bg-black/10 dark:bg-white/12';

function DockContextMenu({
	contextMenu,
	trashCount,
	isRunning,
	canPin,
	canUnpin,
	onClose,
	onOpenTrash,
	onEmptyTrash,
	onShowApp,
	onOpenApp,
	onHideApp,
	onPinApp,
	onUnpinApp,
	onQuitApp,
}: DockContextMenuProps) {
	const contextMenuRef = useRef<HTMLDivElement>(null);

	// Close Dock context menu on Escape or click outside.
	useEffect(() => {
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				event.preventDefault();
				onClose();
			}
		};

		const handlePointerDown = (event: MouseEvent) => {
			const target = event.target;
			if (
				contextMenuRef.current &&
				target instanceof Node &&
				contextMenuRef.current.contains(target)
			) {
				return;
			}
			onClose();
		};

		document.addEventListener('keydown', handleKeyDown);
		document.addEventListener('mousedown', handlePointerDown);
		return () => {
			document.removeEventListener('keydown', handleKeyDown);
			document.removeEventListener('mousedown', handlePointerDown);
		};
	}, [onClose]);

	return (
		<div
			ref={contextMenuRef}
			role="menu"
			aria-label={
				contextMenu.kind === 'trash'
					? 'Trash options'
					: `${getMacosDisplayName(contextMenu.app)} options`
			}
			className="fixed z-[9999] min-w-[168px] -translate-x-1/2 py-1.5 rounded-xl bg-white/72 dark:bg-[#1e1e20]/74 backdrop-blur-2xl saturate-150 border border-black/10 dark:border-white/15 shadow-[0_18px_48px_rgba(0,0,0,0.24)] dark:shadow-[0_18px_48px_rgba(0,0,0,0.45)] text-[13px] select-none animate-in fade-in zoom-in-95 duration-150"
			style={{
				left: `${contextMenu.anchorX}px`,
				bottom: `${contextMenu.bottomOffset}px`,
			}}
			onClick={e => e.stopPropagation()}
			onContextMenu={e => {
				e.preventDefault();
				e.stopPropagation();
			}}
		>
			{contextMenu.kind === 'trash' ? (
				<>
					<button
						type="button"
						role="menuitem"
						className={MENU_ITEM_CLASS}
						onClick={() => {
							onOpenTrash();
							onClose();
						}}
					>
						Open Trash
					</button>
					<div className={MENU_DIVIDER_CLASS} />
					<button
						type="button"
						role="menuitem"
						disabled={trashCount === 0}
						className={`${MENU_ITEM_CLASS} disabled:opacity-40 disabled:pointer-events-none`}
						onClick={() => {
							onEmptyTrash();
							onClose();
						}}
					>
						Empty Trash
					</button>
				</>
			) : isRunning ? (
				<>
					<button
						type="button"
						role="menuitem"
						className={MENU_ITEM_CLASS}
						onClick={() => {
							onShowApp(contextMenu.app);
							onClose();
						}}
					>
						Show
					</button>
					<button
						type="button"
						role="menuitem"
						className={MENU_ITEM_CLASS}
						onClick={() => {
							onHideApp(contextMenu.app.id);
							onClose();
						}}
					>
						Hide
					</button>
					{(canPin || canUnpin) && (
						<>
							<div className={MENU_DIVIDER_CLASS} />
							{canPin ? (
								<button
									type="button"
									role="menuitem"
									className={MENU_ITEM_CLASS}
									onClick={() => {
										onPinApp(contextMenu.app.id);
										onClose();
									}}
								>
									Keep in Dock
								</button>
							) : (
								<button
									type="button"
									role="menuitem"
									className={MENU_ITEM_CLASS}
									onClick={() => {
										onUnpinApp(contextMenu.app.id);
										onClose();
									}}
								>
									Remove from Dock
								</button>
							)}
						</>
					)}
					<div className={MENU_DIVIDER_CLASS} />
					<button
						type="button"
						role="menuitem"
						className={MENU_ITEM_CLASS}
						onClick={() => {
							onQuitApp(contextMenu.app.id);
							onClose();
						}}
					>
						Quit
					</button>
				</>
			) : (
				<>
					<button
						type="button"
						role="menuitem"
						className={MENU_ITEM_CLASS}
						onClick={() => {
							onOpenApp(contextMenu.app);
							onClose();
						}}
					>
						Open
					</button>
					{canUnpin && (
						<>
							<div className={MENU_DIVIDER_CLASS} />
							<button
								type="button"
								role="menuitem"
								className={MENU_ITEM_CLASS}
								onClick={() => {
									onUnpinApp(contextMenu.app.id);
									onClose();
								}}
							>
								Remove from Dock
							</button>
						</>
					)}
				</>
			)}
		</div>
	);
}

export default memo(DockContextMenu);
