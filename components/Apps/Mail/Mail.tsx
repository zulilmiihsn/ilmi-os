'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type React from 'react';
import { MailOpen } from 'lucide-react';
import { useSettingsStore } from '@/stores/settings';
import { useCloudStore } from '@/stores/cloud';
import { buildDirectoryUsers, formatIlmiAddress } from '@/utils/ilmiCloud/protocol';
import { useEdgeSwipeBack } from '@/utils/hooks/useEdgeSwipeBack';
import ComposeModal from './ComposeModal';
import EmailDetail from './EmailDetail';
import MailboxesPane from './MailboxesPane';
import EmailListPane from './EmailListPane';
import { useMailState } from './useMailState';
import {
	DEFAULT_LIST_WIDTH,
	DEFAULT_MAILBOXES_WIDTH,
	MAX_LIST_WIDTH,
	MAX_MAILBOXES_WIDTH,
	MIN_LIST_WIDTH,
	MIN_MAILBOXES_WIDTH,
	clampListWidth,
	clampMailboxesWidth,
} from './mailLayout';

type DragDivider = 'mailboxes' | 'list';

export default function Mail() {
	const darkMode = useSettingsStore(s => s.darkMode);
	const cloudHandle = useCloudStore(s => s.handle);
	const cloudStatus = useCloudStore(s => s.status);
	const onlinePeers = useCloudStore(s => s.onlinePeers);
	const directory = useCloudStore(s => s.directory);
	const directoryUsers = useMemo(
		() => buildDirectoryUsers(onlinePeers, directory, cloudHandle),
		[onlinePeers, directory, cloudHandle]
	);
	const state = useMailState();

	const splitContainerRef = useRef<HTMLDivElement | null>(null);
	const [mailboxesWidth, setMailboxesWidth] = useState(DEFAULT_MAILBOXES_WIDTH);
	const [listWidth, setListWidth] = useState(DEFAULT_LIST_WIDTH);
	const [activeDivider, setActiveDivider] = useState<DragDivider | null>(null);

	const dragRef = useRef<{
		divider: DragDivider;
		startX: number;
		startWidth: number;
	} | null>(null);

	const mailboxesWidthRef = useRef(mailboxesWidth);
	const listWidthRef = useRef(listWidth);
	mailboxesWidthRef.current = mailboxesWidth;
	listWidthRef.current = listWidth;

	const startResize = useCallback((divider: DragDivider, e: React.PointerEvent<HTMLDivElement>) => {
		if (e.button !== 0) return;
		e.preventDefault();
		dragRef.current = {
			divider,
			startX: e.clientX,
			startWidth: divider === 'mailboxes' ? mailboxesWidthRef.current : listWidthRef.current,
		};
		setActiveDivider(divider);
	}, []);

	useEffect(() => {
		if (!activeDivider) return;

		const previousCursor = document.body.style.cursor;
		const previousUserSelect = document.body.style.userSelect;
		document.body.style.cursor = 'col-resize';
		document.body.style.userSelect = 'none';

		const handlePointerMove = (e: PointerEvent) => {
			const drag = dragRef.current;
			if (!drag) return;
			const containerWidth = splitContainerRef.current?.clientWidth ?? 0;
			const delta = e.clientX - drag.startX;
			if (drag.divider === 'mailboxes') {
				setMailboxesWidth(
					clampMailboxesWidth(drag.startWidth + delta, listWidthRef.current, containerWidth)
				);
			} else {
				setListWidth(
					clampListWidth(drag.startWidth + delta, mailboxesWidthRef.current, containerWidth)
				);
			}
		};

		const handlePointerUp = () => {
			dragRef.current = null;
			setActiveDivider(null);
		};

		window.addEventListener('pointermove', handlePointerMove);
		window.addEventListener('pointerup', handlePointerUp);
		window.addEventListener('pointercancel', handlePointerUp);

		return () => {
			document.body.style.cursor = previousCursor;
			document.body.style.userSelect = previousUserSelect;
			window.removeEventListener('pointermove', handlePointerMove);
			window.removeEventListener('pointerup', handlePointerUp);
			window.removeEventListener('pointercancel', handlePointerUp);
		};
	}, [activeDivider]);

	const handleDividerKeyDown = useCallback(
		(divider: DragDivider, e: React.KeyboardEvent<HTMLDivElement>) => {
			if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home') return;
			e.preventDefault();
			const containerWidth = splitContainerRef.current?.clientWidth ?? 0;
			if (e.key === 'Home') {
				if (divider === 'mailboxes') setMailboxesWidth(DEFAULT_MAILBOXES_WIDTH);
				else setListWidth(DEFAULT_LIST_WIDTH);
				return;
			}
			const step = e.key === 'ArrowRight' ? 16 : -16;
			if (divider === 'mailboxes') {
				setMailboxesWidth(prev =>
					clampMailboxesWidth(prev + step, listWidthRef.current, containerWidth)
				);
			} else {
				setListWidth(prev =>
					clampListWidth(prev + step, mailboxesWidthRef.current, containerWidth)
				);
			}
		},
		[]
	);

	const edgeSwipeBack = useEdgeSwipeBack({
		enabled: state.currentView !== 'mailboxes',
		onBack: state.handleBack,
	});

	if (!state.mounted) return null;

	const selectedEmail = state.emails.find(e => e.id === state.selectedEmailId);
	const selectedMailboxObj = state.mailboxesWithCounts.find(m => m.id === state.selectedMailbox);
	const mailboxTitle = selectedMailboxObj?.name || 'All Inboxes';

	return (
		<div
			className={`mail-app @container relative w-full h-full flex flex-col overflow-hidden font-sans ${darkMode ? 'bg-black text-white' : 'bg-[#f2f2f7] text-black'}`}
		>
			{(state.storageCorrupted || state.persistError) && (
				<div
					role="alert"
					className="shrink-0 mx-4 mt-2 px-3 py-2 text-xs rounded-lg bg-red-500/15 text-red-600 dark:text-red-400"
				>
					{state.storageCorrupted
						? 'Stored mailbox data is corrupted. Showing default mail in read-only mode so your saved data is not overwritten.'
						: 'Could not save mailbox changes. Storage may be unavailable — changes will be lost on reload.'}
				</div>
			)}
			<div ref={splitContainerRef} {...edgeSwipeBack} className="flex flex-1 overflow-hidden">
				<MailboxesPane
					darkMode={darkMode}
					isActiveView={state.currentView === 'mailboxes'}
					animationClass={state.animationClass}
					isEditing={state.isEditing}
					width={mailboxesWidth}
					onToggleEditMode={state.toggleEditMode}
					mailboxesWithCounts={state.mailboxesWithCounts}
					hiddenMailboxes={state.hiddenMailboxes}
					selectedMailbox={state.selectedMailbox}
					expandedAccounts={state.expandedAccounts}
					emails={state.emails}
					onToggleHiddenMailbox={state.toggleHiddenMailbox}
					onNavigateToMailbox={state.navigateToMailbox}
					onToggleAccount={state.toggleAccount}
					onOpenCompose={state.openNewCompose}
				/>

				{/* Resizable Splitter 1: Mailboxes <-> Message List */}
				<div
					role="separator"
					aria-orientation="vertical"
					aria-label="Resize mailboxes sidebar"
					aria-valuemin={MIN_MAILBOXES_WIDTH}
					aria-valuemax={MAX_MAILBOXES_WIDTH}
					aria-valuenow={mailboxesWidth}
					tabIndex={0}
					onPointerDown={e => startResize('mailboxes', e)}
					onDoubleClick={() => setMailboxesWidth(DEFAULT_MAILBOXES_WIDTH)}
					onKeyDown={e => handleDividerKeyDown('mailboxes', e)}
					title="Drag to resize sidebar (double-click to reset)"
					className="hidden @2xl:flex relative z-10 w-[7px] -mx-[3px] shrink-0 cursor-col-resize items-stretch justify-center select-none touch-none group focus:outline-none"
				>
					<div
						className={`h-full transition-colors ${
							activeDivider === 'mailboxes'
								? 'w-[2px] bg-ios-blue'
								: darkMode
									? 'w-px bg-white/10 group-hover:w-[2px] group-hover:bg-white/25 group-focus-visible:w-[2px] group-focus-visible:bg-ios-blue'
									: 'w-px bg-black/10 group-hover:w-[2px] group-hover:bg-black/25 group-focus-visible:w-[2px] group-focus-visible:bg-ios-blue'
						}`}
					/>
				</div>

				<EmailListPane
					darkMode={darkMode}
					isActiveView={state.currentView === 'list'}
					animationClass={state.animationClass}
					mailboxTitle={mailboxTitle}
					isEditing={state.isEditing}
					width={listWidth}
					searchQuery={state.searchQuery}
					displayEmails={state.displayEmails}
					selectedEmailId={state.selectedEmailId}
					selectedForAction={state.selectedForAction}
					isUnreadFilterActive={state.isUnreadFilterActive}
					onBack={state.handleBack}
					onToggleEditMode={state.toggleEditMode}
					onSearchChange={state.setSearchQuery}
					onNavigateToEmail={state.navigateToEmail}
					onDeleteEmail={state.handleDeleteEmail}
					onArchiveEmail={state.handleArchiveEmail}
					onBatchArchive={state.handleBatchArchive}
					onBatchDelete={state.handleBatchDelete}
					onToggleUnreadFilter={() => state.setIsUnreadFilterActive(!state.isUnreadFilterActive)}
					onOpenCompose={state.openNewCompose}
				/>

				{/* Resizable Splitter 2: Message List <-> Reading Pane */}
				<div
					role="separator"
					aria-orientation="vertical"
					aria-label="Resize message list"
					aria-valuemin={MIN_LIST_WIDTH}
					aria-valuemax={MAX_LIST_WIDTH}
					aria-valuenow={listWidth}
					tabIndex={0}
					onPointerDown={e => startResize('list', e)}
					onDoubleClick={() => setListWidth(DEFAULT_LIST_WIDTH)}
					onKeyDown={e => handleDividerKeyDown('list', e)}
					title="Drag to resize message list (double-click to reset)"
					className="hidden @2xl:flex relative z-10 w-[7px] -mx-[3px] shrink-0 cursor-col-resize items-stretch justify-center select-none touch-none group focus:outline-none"
				>
					<div
						className={`h-full transition-colors ${
							activeDivider === 'list'
								? 'w-[2px] bg-ios-blue'
								: darkMode
									? 'w-px bg-white/10 group-hover:w-[2px] group-hover:bg-white/25 group-focus-visible:w-[2px] group-focus-visible:bg-ios-blue'
									: 'w-px bg-black/10 group-hover:w-[2px] group-hover:bg-black/25 group-focus-visible:w-[2px] group-focus-visible:bg-ios-blue'
						}`}
					/>
				</div>

				{/* 3. Email Detail Reading Pane */}
				<div
					data-mail-pane="detail"
					className={`
					flex-col flex-1 min-w-0
					${state.currentView === 'detail' ? `flex ${state.animationClass}` : 'hidden @2xl:flex'}
				`}
				>
					{selectedEmail ? (
						<EmailDetail
							email={selectedEmail}
							mailboxName={mailboxTitle}
							onBack={state.handleBack}
							onReply={state.handleReply}
							onNewEmail={state.openNewCompose}
							onDelete={state.handleDeleteEmail}
							onArchive={state.handleArchiveEmail}
							onToggleFlag={state.handleToggleFlag}
							onPrev={state.handlePrevEmail}
							onNext={state.handleNextEmail}
							hasPrev={state.hasPrevEmail}
							hasNext={state.hasNextEmail}
							darkMode={darkMode}
						/>
					) : (
						<div
							className={`flex-1 flex items-center justify-center ${darkMode ? 'bg-black text-gray-400' : 'bg-white text-gray-500'}`}
						>
							<div className="text-center">
								<MailOpen aria-hidden="true" size={48} className="mx-auto mb-3 opacity-30" />
								<p className="text-base font-medium">No Message Selected</p>
							</div>
						</div>
					)}
				</div>
			</div>

			{/* Compose Modal */}
			{state.isComposeOpen && (
				<ComposeModal
					darkMode={darkMode}
					initialTo={state.composeDraft?.to}
					initialSubject={state.composeDraft?.subject}
					initialBody={state.composeDraft?.body}
					fromAddress={cloudHandle ? formatIlmiAddress(cloudHandle) : ''}
					cloudStatus={cloudStatus}
					directoryUsers={directoryUsers}
					onClose={state.closeCompose}
					onSend={state.handleSendEmail}
				/>
			)}
		</div>
	);
}
