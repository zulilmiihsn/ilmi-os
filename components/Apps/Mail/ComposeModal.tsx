'use client';

import { useState, useEffect, useRef, memo } from 'react';
import { triggerHaptic } from '../../../utils/haptic';
import { useRestoreFocus } from '../../../utils/hooks/useRestoreFocus';
import { useFocusTrap } from '../../../utils/hooks/useFocusTrap';

interface ComposeModalProps {
	onClose: () => void;
	onSend: (to: string, subject: string, body: string) => boolean;
	darkMode?: boolean;
	initialTo?: string;
	initialSubject?: string;
	initialBody?: string;
}

function ComposeModal({
	onClose,
	onSend,
	darkMode = false,
	initialTo = '',
	initialSubject = '',
	initialBody = '',
}: ComposeModalProps) {
	const [to, setTo] = useState(initialTo);
	const [subject, setSubject] = useState(initialSubject);
	const [body, setBody] = useState(initialBody);
	const [sendError, setSendError] = useState(false);
	const [isClosing, setIsClosing] = useState(false);
	const [isVisible, setIsVisible] = useState(false);
	const modalRef = useRef<HTMLDivElement>(null);
	const closedRef = useRef(false);
	const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const onCloseRef = useRef(onClose);
	onCloseRef.current = onClose;
	// Mounted only while open: restores focus on send/close/unmount.
	useRestoreFocus(true, modalRef);
	useFocusTrap(true, modalRef);

	const finishClose = () => {
		if (closedRef.current) return;
		closedRef.current = true;
		if (closeTimerRef.current !== null) {
			clearTimeout(closeTimerRef.current);
			closeTimerRef.current = null;
		}
		onCloseRef.current();
	};

	useEffect(() => {
		const frameId = requestAnimationFrame(() => setIsVisible(true));
		return () => {
			cancelAnimationFrame(frameId);
			if (closeTimerRef.current !== null) {
				clearTimeout(closeTimerRef.current);
				closeTimerRef.current = null;
			}
		};
	}, []);

	const handleClose = () => {
		triggerHaptic('light');
		if (
			typeof window !== 'undefined' &&
			typeof window.matchMedia === 'function' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches
		) {
			finishClose();
			return;
		}
		setIsClosing(true);
		if (closeTimerRef.current !== null) {
			clearTimeout(closeTimerRef.current);
		}
		closeTimerRef.current = setTimeout(finishClose, 280);
	};

	const handleSend = () => {
		if (!to) return;
		triggerHaptic('medium');
		if (!onSend(to, subject, body)) {
			setSendError(true);
			return;
		}
		setSendError(false);
		handleClose();
	};

	const handleTransitionEnd = (e: React.TransitionEvent) => {
		if (e.target === modalRef.current && isClosing) {
			finishClose();
		}
	};

	return (
		<div className="absolute inset-0 z-50 flex items-end @2xl:items-center justify-center @2xl:p-6 pointer-events-none">
			{/* Backdrop */}
			<div
				className={`absolute inset-0 bg-black/40 backdrop-blur-xs transition-opacity duration-300 pointer-events-auto ${
					isVisible && !isClosing ? 'opacity-100' : 'opacity-0'
				}`}
				onClick={handleClose}
			/>

			{/* iOS Slide-up Sheet on Mobile / Centered Floating Card on Desktop */}
			<div
				ref={modalRef}
				role="dialog"
				aria-modal="true"
				aria-label="New Message"
				onKeyDown={e => {
					if (e.key === 'Escape') handleClose();
				}}
				className={`relative w-full h-[92%] rounded-t-2xl @2xl:max-w-[540px] @2xl:h-auto @2xl:max-h-[85%] @2xl:rounded-2xl @2xl:border shadow-2xl flex flex-col overflow-hidden pointer-events-auto transition-all duration-300 ease-out transform ${
					darkMode
						? 'bg-[#1c1c1e] text-white @2xl:border-white/15'
						: 'bg-white text-black @2xl:border-black/10'
				} ${
					isVisible && !isClosing
						? 'translate-y-0 @2xl:scale-100 @2xl:opacity-100'
						: 'translate-y-full @2xl:translate-y-0 @2xl:scale-95 @2xl:opacity-0'
				}`}
				onTransitionEnd={handleTransitionEnd}
			>
				{/* Header */}
				<div
					className={`flex items-center justify-between px-4 py-3 border-b shrink-0 ${
						darkMode ? 'border-white/10' : 'border-gray-100'
					}`}
				>
					<button
						type="button"
						onClick={handleClose}
						className="text-ios-blue text-base font-normal active:opacity-50 transition-opacity"
					>
						Cancel
					</button>
					<span className="font-semibold text-base">New Message</span>
					<button
						type="button"
						onClick={handleSend}
						disabled={!to.trim()}
						className={`font-semibold text-base transition-opacity ${
							to.trim() ? 'text-ios-blue active:opacity-50' : 'text-gray-500/50 dark:text-gray-400/50'
						}`}
					>
						Send
					</button>
				</div>

				{sendError && (
					<div
						role="alert"
						className="mx-4 mt-2 px-3 py-2 text-xs rounded-lg bg-red-500/15 text-red-600 dark:text-red-400"
					>
						Could not save the message. Storage may be unavailable — your draft is kept open.
					</div>
				)}

				{/* Fields */}
				<div className="flex flex-col text-sm shrink-0">
					<div
						className={`flex items-center px-4 py-2.5 border-b ${
							darkMode ? 'border-white/10' : 'border-gray-100'
						}`}
					>
						<span className="text-gray-500 dark:text-gray-400 w-16">To:</span>
						<input
							type="text"
							value={to}
							onChange={e => setTo(e.target.value)}
							placeholder="recipient@example.com"
							aria-label="To"
							className="flex-1 bg-transparent outline-none text-sm placeholder-gray-500 dark:placeholder-gray-400"
							autoFocus={!initialTo}
						/>
					</div>
					<div
						className={`flex items-center px-4 py-2.5 border-b ${
							darkMode ? 'border-white/10' : 'border-gray-100'
						}`}
					>
						<span className="text-gray-500 dark:text-gray-400 w-16">From:</span>
						<span className="text-gray-500 dark:text-gray-400">user@ilmi.os</span>
					</div>
					<div
						className={`flex items-center px-4 py-2.5 border-b ${
							darkMode ? 'border-white/10' : 'border-gray-100'
						}`}
					>
						<span className="text-gray-500 dark:text-gray-400 w-16">Subject:</span>
						<input
							type="text"
							value={subject}
							onChange={e => setSubject(e.target.value)}
							placeholder="Subject"
							aria-label="Subject"
							className="flex-1 bg-transparent outline-none text-sm placeholder-gray-500 dark:placeholder-gray-400"
						/>
					</div>
				</div>

				{/* Body */}
				<textarea
					value={body}
					onChange={e => setBody(e.target.value)}
					className="flex-1 min-h-[200px] p-4 bg-transparent outline-none resize-none text-[15px] leading-relaxed placeholder-gray-500 dark:placeholder-gray-400"
					placeholder="Sent from iLmi Mail"
					aria-label="Message body"
					autoFocus={Boolean(initialTo)}
				/>
			</div>
		</div>
	);
}

export default memo(ComposeModal);
