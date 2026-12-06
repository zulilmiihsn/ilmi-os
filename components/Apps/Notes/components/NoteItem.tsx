'use client';

import Image from 'next/image';
import type { Note } from '../types';
import { formatNoteTimestamp } from '../hooks/notesStorage';

interface NoteItemProps {
	note: Note;
	onClick: (note: Note) => void;
	selectionMode: boolean;
	isActive?: boolean;
	isLast: boolean;
}

export default function NoteItem({
	note,
	onClick,
	selectionMode,
	isActive = false,
	isLast,
}: NoteItemProps) {
	return (
		<div
			onClick={() => onClick(note)}
			onKeyDown={e => {
				if (e.key === 'Enter' || e.key === ' ') {
					e.preventDefault();
					onClick(note);
				}
			}}
			role="button"
			tabIndex={0}
			aria-label={note.title || 'New Note'}
			className={`flex min-w-0 overflow-hidden pl-4 pr-0 py-0 @xl:px-3 @xl:rounded-lg active:bg-gray-200 dark:active:bg-[#2C2C2E] transition-colors cursor-pointer group ${
				isActive
					? '@xl:bg-[#ffe69c]/60 dark:@xl:bg-[#e5b324]/20'
					: '@xl:hover:bg-black/[0.04] dark:@xl:hover:bg-white/[0.05]'
			}`}
		>
			{selectionMode && (
				<div className="flex items-center justify-center mr-3 py-3 transition-opacity">
					<div
						className={`w-[22px] h-[22px] rounded-full border-[1.5px] flex items-center justify-center transition-colors ${
							note.selected
								? 'bg-[#c98a00] border-[#c98a00] dark:bg-ios-yellow dark:border-ios-yellow'
								: 'border-gray-400 bg-transparent'
						}`}
					>
						{note.selected && (
							<svg
								aria-hidden="true"
								className="w-3.5 h-3.5 text-white dark:text-black"
								fill="none"
								viewBox="0 0 24 24"
								stroke="currentColor"
							>
								<path
									strokeLinecap="round"
									strokeLinejoin="round"
									strokeWidth={3}
									d="M5 13l4 4L19 7"
								/>
							</svg>
						)}
					</div>
				</div>
			)}

			<div
				className={`flex-1 min-w-0 flex py-3 @xl:py-2.5 pr-4 @xl:pr-0 ${
					!isLast
						? `border-b border-gray-200 dark:border-white/10 ${
								isActive
									? '@xl:border-transparent dark:@xl:border-transparent'
									: '@xl:border-black/[0.06] dark:@xl:border-white/[0.06]'
							}`
						: ''
				}`}
			>
				<div className={`flex-1 min-w-0 ${note.hasImage && note.imageSrc ? 'mr-2' : ''}`}>
					<h3 className="text-sm @xl:text-[13px] font-semibold text-black dark:text-white truncate leading-tight mb-0.5">
						{note.title || 'New Note'}
					</h3>
					<div className="flex items-baseline min-w-0 text-xs text-gray-500 dark:text-gray-400 leading-snug">
						<span className="mr-2 whitespace-nowrap shrink-0">
							{formatNoteTimestamp(note.date)}
						</span>
						<span className="truncate min-w-0 flex-1">{note.content || 'No additional text'}</span>
					</div>
					<div className="flex items-center text-[11px] text-gray-500 dark:text-gray-400 mt-1.5">
						<svg
							aria-hidden="true"
							className="w-3 h-3 mr-1"
							fill="none"
							viewBox="0 0 24 24"
							stroke="currentColor"
						>
							<path
								strokeLinecap="round"
								strokeLinejoin="round"
								strokeWidth={2}
								d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"
							/>
						</svg>
						{note.folder}
					</div>
				</div>

				{note.hasImage && note.imageSrc && (
					<div className="w-12 h-12 rounded-[6px] overflow-hidden shrink-0 bg-gray-200 self-start mt-0.5 relative">
						<Image
							src={note.imageSrc}
							alt=""
							fill
							className="object-cover"
							unoptimized={note.imageSrc.startsWith('data:')}
						/>
					</div>
				)}
			</div>
		</div>
	);
}
