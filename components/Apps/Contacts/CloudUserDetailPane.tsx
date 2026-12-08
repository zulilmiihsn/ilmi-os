'use client';

import { Check, ChevronLeft, Mail, MessageCircle, UserPlus } from 'lucide-react';
import { formatIlmiAddress, type DirectoryUser } from '@/utils/ilmiCloud/protocol';
import { GLASS_PILL_CLASS } from './ContactDetailPane';

export interface CloudUserDetailPaneProps {
	user: DirectoryUser;
	isMobileLayout: boolean;
	darkMode: boolean;
	cardBg: string;
	dividerColor: string;
	subtleText: string;
	alreadySaved: boolean;
	onBack: () => void;
	onOpenMessagesTo: (address: string) => void;
	onOpenMailTo: (address: string) => void;
	onSaveToContacts: (user: DirectoryUser) => void;
}

export function CloudUserDetailPane({
	user,
	isMobileLayout,
	darkMode,
	cardBg,
	dividerColor,
	subtleText,
	alreadySaved,
	onBack,
	onOpenMessagesTo,
	onOpenMailTo,
	onSaveToContacts,
}: CloudUserDetailPaneProps) {
	const addr = formatIlmiAddress(user.handle);
	const initial = (user.displayName.trim().charAt(0) || user.handle.charAt(0) || '?').toUpperCase();

	return (
		<div className={`flex-1 min-h-0 overflow-y-auto ${darkMode ? 'bg-[#000000]' : 'bg-[#f2f2f7]'}`}>
			<div
				className={`relative px-4 text-white overflow-hidden ${
					isMobileLayout ? 'pt-5 pb-7' : 'pt-4 pb-6'
				}`}
				style={{
					backgroundImage:
						'linear-gradient(180deg, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0.08) 40%, rgba(0,0,0,0.24) 100%), linear-gradient(155deg, #0a84ff 0%, #3b5998 100%)',
				}}
			>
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
						<span className="text-[12px] font-medium uppercase tracking-wider text-white/80">
							iLmi Cloud Directory
						</span>
					)}
					<span
						className={`${GLASS_PILL_CLASS} inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium text-white`}
					>
						<span
							aria-hidden="true"
							className={`w-2 h-2 rounded-full ${user.online ? 'bg-emerald-400' : 'bg-white/50'}`}
						/>
						<span>{user.online ? 'Online' : 'Recent'}</span>
					</span>
				</div>

				<div className="relative z-10 flex flex-col items-center text-center">
					<div
						aria-hidden="true"
						className={`${
							isMobileLayout ? 'w-[96px] h-[96px] text-[36px]' : 'w-[88px] h-[88px] text-[32px]'
						} rounded-full overflow-hidden flex items-center justify-center font-semibold tracking-tight text-white border border-white/25 bg-white/15 shadow-lg mb-3.5`}
					>
						{user.avatarUrl ? (
							// eslint-disable-next-line @next/next/no-img-element
							<img
								src={user.avatarUrl}
								alt={user.displayName}
								className="w-full h-full object-cover"
							/>
						) : (
							<span>{initial}</span>
						)}
					</div>
					<h2 className="text-[28px] leading-[34px] font-bold tracking-[0.01em] text-white break-words max-w-full">
						{user.displayName}
					</h2>
					<p className="mt-1 text-[14px] font-mono text-white/85">{addr}</p>
				</div>

				<div className="relative z-10 mt-6 grid grid-cols-3 gap-2 max-w-sm mx-auto">
					<button
						type="button"
						onClick={() => onOpenMessagesTo(addr)}
						className={`${GLASS_PILL_CLASS} flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 rounded-[14px] active:scale-[0.98] transition`}
					>
						<MessageCircle aria-hidden="true" className="w-5 h-5 text-white" />
						<span className="text-[11px] font-medium text-white/95">message</span>
					</button>
					<button
						type="button"
						onClick={() => onOpenMailTo(addr)}
						className={`${GLASS_PILL_CLASS} flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 rounded-[14px] active:scale-[0.98] transition`}
					>
						<Mail aria-hidden="true" className="w-5 h-5 text-white" />
						<span className="text-[11px] font-medium text-white/95">mail</span>
					</button>
					<button
						type="button"
						onClick={() => onSaveToContacts(user)}
						className={`${GLASS_PILL_CLASS} flex flex-col items-center justify-center gap-1 py-2.5 px-1.5 rounded-[14px] active:scale-[0.98] transition`}
					>
						{alreadySaved ? (
							<Check aria-hidden="true" className="w-5 h-5 text-white" />
						) : (
							<UserPlus aria-hidden="true" className="w-5 h-5 text-white" />
						)}
						<span className="text-[11px] font-medium text-white/95">
							{alreadySaved ? 'saved' : 'save'}
						</span>
					</button>
				</div>
			</div>

			<div
				className={`px-4 pt-4 space-y-3 max-w-2xl mx-auto ${
					isMobileLayout ? 'pb-[max(env(safe-area-inset-bottom),2rem)]' : 'pb-8'
				}`}
			>
				<div className={`${cardBg} rounded-[14px] px-4 py-3`}>
					<div className={`text-[13px] ${subtleText} mb-0.5`}>iLmi address</div>
					<button
						type="button"
						onClick={() => onOpenMailTo(addr)}
						className="text-[17px] leading-[22px] font-mono text-ios-blue hover:underline text-left select-text break-all"
					>
						{addr}
					</button>
				</div>

				<div className={`${cardBg} rounded-[14px] overflow-hidden`}>
					<button
						type="button"
						onClick={() => onOpenMessagesTo(addr)}
						className={`w-full px-4 py-3 text-left text-[17px] leading-[22px] text-ios-blue active:scale-[0.99] transition border-b ${dividerColor} ${
							darkMode ? 'hover:bg-white/[0.04]' : 'hover:bg-black/[0.03]'
						}`}
					>
						Send Live Message
					</button>
					<button
						type="button"
						onClick={() => onOpenMailTo(addr)}
						className={`w-full px-4 py-3 text-left text-[17px] leading-[22px] text-ios-blue active:scale-[0.99] transition ${
							darkMode ? 'hover:bg-white/[0.04]' : 'hover:bg-black/[0.03]'
						}`}
					>
						Send Live Mail
					</button>
				</div>
			</div>
		</div>
	);
}
