'use client';

import type { ReactNode } from 'react';
import { Check, ChevronLeft, Mail, MessageCircle, Phone, Video } from 'lucide-react';
import { formatIlmiAddress, isIlmiAddress } from '@/utils/ilmiCloud/protocol';
import { getFullName, getInitials, parseAvatarGradient, type Contact } from './contactsStorage';

export const GLASS_PILL_CLASS =
	'bg-white/18 hover:bg-white/26 active:bg-white/32 backdrop-blur-xl backdrop-saturate-150 border border-white/26 shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.38),0_2px_10px_rgba(0,0,0,0.12)]';

function dispatchOpenApp(appId: 'messages' | 'phone' | 'mail') {
	if (typeof window === 'undefined') return;
	window.dispatchEvent(new CustomEvent('ilmi:open-app', { detail: appId }));
}

export interface ContactDetailPaneProps {
	contact: Contact;
	isMobileLayout: boolean;
	darkMode: boolean;
	cardBg: string;
	subtleText: string;
	cloudHandle: string;
	copiedId: string | null;
	videoNotice: string | null;
	confirmDeleteId: string | null;
	banner: ReactNode;
	onBack: () => void;
	onEdit: (contact: Contact) => void;
	onOpenMessagesTo: (address: string) => void;
	onOpenMailTo: (address: string) => void;
	onVideoAction: () => void;
	onShareContact: (contact: Contact) => void;
	onRequestDelete: (id: string) => void;
	onCancelDelete: () => void;
	onConfirmDelete: (contact: Contact) => void;
}

export function ContactDetailPane({
	contact,
	isMobileLayout,
	darkMode,
	cardBg,
	subtleText,
	cloudHandle,
	copiedId,
	videoNotice,
	confirmDeleteId,
	banner,
	onBack,
	onEdit,
	onOpenMessagesTo,
	onOpenMailTo,
	onVideoAction,
	onShareContact,
	onRequestDelete,
	onCancelDelete,
	onConfirmDelete,
}: ContactDetailPaneProps) {
	const [gradFrom, gradTo] = parseAvatarGradient(contact.avatarColor);
	const fullName = getFullName(contact);
	const initials = getInitials(contact);
	const subtitle = [contact.role, contact.company].filter(Boolean).join(' · ');
	const isCopied = copiedId === contact.id;
	const isConfirmingDelete = confirmDeleteId === contact.id;
	const hasEmail = contact.email.trim().length > 0;

	return (
		<div className={`flex-1 min-h-0 overflow-y-auto ${darkMode ? 'bg-[#000000]' : 'bg-[#f2f2f7]'}`}>
			{/* iOS 18 Contact Poster Banner */}
			<div
				className={`relative px-4 text-white overflow-hidden ${
					isMobileLayout ? 'pt-5 pb-7' : 'pt-4 pb-6'
				}`}
				style={{
					backgroundImage: `linear-gradient(180deg, rgba(0,0,0,0.34) 0%, rgba(0,0,0,0.06) 36%, rgba(0,0,0,0.22) 100%), radial-gradient(circle at 50% 34%, rgba(255,255,255,0.16), transparent 58%), linear-gradient(180deg, ${gradFrom} 0%, ${gradTo} 100%)`,
				}}
			>
				{/* Seamless top gradient scrim for cohesive mobile edge */}
				<div
					aria-hidden="true"
					className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/25 via-black/10 to-transparent"
				/>

				{/* Poster Top Navigation Controls (pinned on scroll) */}
				<div
					className={`sticky top-0 z-20 flex items-center justify-between ${
						isMobileLayout ? 'mb-6' : 'mb-5'
					}`}
				>
					{isMobileLayout ? (
						<button
							type="button"
							onClick={onBack}
							className={`${GLASS_PILL_CLASS} inline-flex items-center gap-0.5 pl-2 pr-3 py-1.5 rounded-full active:scale-[0.98] text-[15px] font-medium text-white transition`}
						>
							<ChevronLeft aria-hidden="true" className="w-4 h-4 -ml-0.5" />
							<span>Contacts</span>
						</button>
					) : (
						<span className="text-[12px] font-medium uppercase tracking-wider text-white/75">
							{contact.isMyCard ? 'My Card' : 'Contact Poster'}
						</span>
					)}

					<button
						type="button"
						onClick={() => onEdit(contact)}
						className={`${GLASS_PILL_CLASS} px-3.5 py-1.5 rounded-full active:scale-[0.98] text-[15px] font-medium text-white transition`}
					>
						Edit
					</button>
				</div>

				{/* Monogram Avatar + Identity */}
				<div className="relative z-10 flex flex-col items-center text-center">
					<div
						aria-hidden="true"
						className={`${
							isMobileLayout ? 'w-[96px] h-[96px] text-[36px]' : 'w-[88px] h-[88px] text-[32px]'
						} rounded-full flex items-center justify-center font-semibold tracking-tight text-white border border-white/25 bg-white/15 shadow-lg mb-3.5`}
					>
						{initials}
					</div>
					<h2 className="text-[28px] leading-[34px] font-bold tracking-[0.01em] text-white break-words max-w-full">
						{fullName}
					</h2>
					{subtitle && (
						<p className="mt-1 text-[15px] leading-5 text-white/80 max-w-md">{subtitle}</p>
					)}
				</div>

				{/* 4 Authentic iOS 26 Liquid Glass Action Pills: message, call, video, mail */}
				<div className="relative z-10 mt-6 grid grid-cols-4 gap-2 max-w-md mx-auto">
					<button
						type="button"
						onClick={() => {
							if (isIlmiAddress(contact.email)) {
								onOpenMessagesTo(contact.email.trim());
							} else {
								dispatchOpenApp('messages');
							}
						}}
						className={`${GLASS_PILL_CLASS} flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 rounded-[14px] active:scale-[0.98] transition`}
					>
						<MessageCircle aria-hidden="true" className="w-5 h-5 text-white" />
						<span className="text-[11px] font-medium text-white/95">message</span>
					</button>
					<button
						type="button"
						onClick={() => dispatchOpenApp('phone')}
						className={`${GLASS_PILL_CLASS} flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 rounded-[14px] active:scale-[0.98] transition`}
					>
						<Phone aria-hidden="true" className="w-5 h-5 text-white" />
						<span className="text-[11px] font-medium text-white/95">call</span>
					</button>
					<button
						type="button"
						onClick={onVideoAction}
						className={`${GLASS_PILL_CLASS} flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 rounded-[14px] active:scale-[0.98] transition`}
					>
						<Video aria-hidden="true" className="w-5 h-5 text-white" />
						<span className="text-[11px] font-medium text-white/95">video</span>
					</button>
					<button
						type="button"
						disabled={!hasEmail}
						onClick={() => {
							if (hasEmail) onOpenMailTo(contact.email.trim());
						}}
						className={`flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 rounded-[14px] transition ${
							hasEmail
								? `${GLASS_PILL_CLASS} active:scale-[0.98]`
								: 'bg-white/[0.1] opacity-45 cursor-not-allowed'
						}`}
					>
						<Mail aria-hidden="true" className="w-5 h-5 text-white" />
						<span className="text-[11px] font-medium text-white/95">mail</span>
					</button>
				</div>

				{/* Subtle inline FaceTime offline feedback toast */}
				{videoNotice && (
					<div role="status" aria-live="polite" className="relative z-10 mt-3 flex justify-center">
						<span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/45 backdrop-blur-md text-[12px] font-medium text-white/95">
							<Video aria-hidden="true" className="w-3.5 h-3.5 text-white/80" />
							{videoNotice}
						</span>
					</div>
				)}
			</div>

			{/* Banner inside detail view if needed */}
			{banner}

			{/* Grouped iOS Detail Cards */}
			<div
				className={`px-4 pt-4 space-y-3 max-w-2xl mx-auto ${
					isMobileLayout ? 'pb-[max(env(safe-area-inset-bottom),2rem)]' : 'pb-8'
				}`}
			>
				{contact.isMyCard && cloudHandle && (
					<div className={`${cardBg} rounded-[14px] px-4 py-3`}>
						<div className={`text-[13px] ${subtleText} mb-0.5`}>iLmi Cloud</div>
						<div className="text-[16px] leading-[22px] font-mono text-ios-blue select-text break-all">
							{formatIlmiAddress(cloudHandle)}
						</div>
					</div>
				)}

				{contact.phone && (
					<div className={`${cardBg} rounded-[14px] px-4 py-3`}>
						<div className={`text-[13px] ${subtleText} mb-0.5`}>mobile</div>
						<button
							type="button"
							onClick={() => dispatchOpenApp('phone')}
							className="text-[17px] leading-[22px] text-ios-blue hover:underline text-left select-text break-all"
						>
							{contact.phone}
						</button>
					</div>
				)}

				{contact.email && (
					<div className={`${cardBg} rounded-[14px] px-4 py-3`}>
						<div className={`text-[13px] ${subtleText} mb-0.5`}>email</div>
						<button
							type="button"
							onClick={() => onOpenMailTo(contact.email.trim())}
							className="text-[17px] leading-[22px] text-ios-blue hover:underline text-left select-text break-all"
						>
							{contact.email}
						</button>
					</div>
				)}

				{contact.website && (
					<div className={`${cardBg} rounded-[14px] px-4 py-3`}>
						<div className={`text-[13px] ${subtleText} mb-0.5`}>website</div>
						<div className="text-[17px] leading-[22px] text-ios-blue select-text break-all">
							{contact.website}
						</div>
					</div>
				)}

				{contact.location && (
					<div className={`${cardBg} rounded-[14px] px-4 py-3`}>
						<div className={`text-[13px] ${subtleText} mb-0.5`}>location</div>
						<div className="text-[17px] leading-[22px] select-text">{contact.location}</div>
					</div>
				)}

				<div className={`${cardBg} rounded-[14px] px-4 py-3`}>
					<div className={`text-[13px] ${subtleText} mb-1`}>Notes</div>
					<p
						className={`text-[15px] leading-relaxed whitespace-pre-wrap select-text ${
							contact.notes ? '' : subtleText
						}`}
					>
						{contact.notes || 'No notes'}
					</p>
				</div>

				{/* Authentic iOS Share Contact Grouped Row */}
				<div className={`${cardBg} rounded-[14px] overflow-hidden`}>
					<button
						type="button"
						onClick={() => onShareContact(contact)}
						className={`w-full px-4 py-3 flex items-center justify-between text-left text-[17px] leading-[22px] text-ios-blue active:scale-[0.99] transition ${
							darkMode ? 'hover:bg-white/[0.04]' : 'hover:bg-black/[0.03]'
						}`}
					>
						<span>Share Contact</span>
						{isCopied && (
							<span
								role="status"
								aria-live="polite"
								className="inline-flex items-center gap-1 text-[14px] font-medium text-ios-blue"
							>
								<Check aria-hidden="true" className="w-4 h-4" />
								Copied
							</span>
						)}
					</button>
				</div>

				{/* Delete Contact Card (non-MyCard only) */}
				{!contact.isMyCard && (
					<div className={`${cardBg} rounded-[14px] overflow-hidden`}>
						{isConfirmingDelete ? (
							<div className="p-3 flex items-center justify-between gap-2">
								<span className="text-[14px] font-medium">Delete {fullName}?</span>
								<div className="flex items-center gap-2">
									<button
										type="button"
										onClick={onCancelDelete}
										className={`px-3 py-1.5 rounded-lg text-[14px] font-medium transition active:scale-[0.98] ${
											darkMode
												? 'bg-[#2c2c2e] text-white hover:bg-[#3a3a3c]'
												: 'bg-[#e5e5ea] text-[#1c1c1e] hover:bg-[#d1d1d6]'
										}`}
									>
										Cancel
									</button>
									<button
										type="button"
										onClick={() => onConfirmDelete(contact)}
										className="px-3 py-1.5 rounded-lg text-[14px] font-semibold bg-ios-red text-white hover:opacity-90 active:scale-[0.98] transition"
									>
										Delete
									</button>
								</div>
							</div>
						) : (
							<button
								type="button"
								onClick={() => onRequestDelete(contact.id)}
								className="w-full px-4 py-3 text-left text-[17px] leading-[22px] text-ios-red hover:bg-ios-red/10 active:scale-[0.99] transition"
							>
								Delete Contact
							</button>
						)}
					</div>
				)}
			</div>
		</div>
	);
}
