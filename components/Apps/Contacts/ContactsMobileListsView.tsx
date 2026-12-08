'use client';

import { Check, ChevronRight, Cloud, Globe, Users } from 'lucide-react';

export type ContactsActiveList = 'all' | 'icloud' | 'ilmi';

export interface ContactsMobileListsViewProps {
	darkMode: boolean;
	cardBg: string;
	subtleText: string;
	activeList: ContactsActiveList;
	contactsCount: number;
	cloudUsersCount: number;
	onDone: () => void;
	onSelectList: (list: ContactsActiveList) => void;
}

export function ContactsMobileListsView({
	darkMode,
	cardBg,
	subtleText,
	activeList,
	contactsCount,
	cloudUsersCount,
	onDone,
	onSelectList,
}: ContactsMobileListsViewProps) {
	const rowHover = darkMode ? 'hover:bg-white/[0.04]' : 'hover:bg-black/[0.03]';

	return (
		<div
			className={`ios-push-left flex flex-col flex-1 min-h-0 ${
				darkMode ? 'bg-[#000000]' : 'bg-[#f2f2f7]'
			}`}
		>
			{/* iOS Lists Top Bar */}
			<div className="shrink-0 px-4 pt-2 pb-2">
				<div className="flex items-center justify-end h-9">
					<button
						type="button"
						onClick={onDone}
						className="text-ios-blue text-[17px] font-semibold hover:opacity-75 active:scale-[0.98] transition"
					>
						Done
					</button>
				</div>
				<h1 className="text-ios-large-title tracking-tight mt-0.5">Lists</h1>
			</div>

			{/* iOS Lists Grouped Rows */}
			<div className="flex-1 min-h-0 overflow-y-auto px-4 pt-2 pb-[max(env(safe-area-inset-bottom),2rem)] space-y-6">
				<div className={`${cardBg} rounded-[14px] overflow-hidden`}>
					<button
						type="button"
						onClick={() => onSelectList('all')}
						className={`w-full px-4 py-3 flex items-center justify-between text-left active:scale-[0.99] transition ${rowHover}`}
					>
						<span className="flex items-center gap-3 min-w-0">
							<Users aria-hidden="true" className="w-5 h-5 text-ios-blue shrink-0" />
							<span className="text-[17px] font-normal truncate">All Contacts</span>
						</span>
						<span className="flex items-center gap-2 shrink-0">
							{activeList === 'all' && (
								<Check aria-hidden="true" className="w-4 h-4 text-ios-blue" />
							)}
							<span className={`text-[17px] ${subtleText}`}>{contactsCount}</span>
							<ChevronRight aria-hidden="true" className={`w-4 h-4 ${subtleText}`} />
						</span>
					</button>
				</div>

				<div>
					<div
						className={`px-4 mb-1.5 text-[13px] font-normal uppercase tracking-wide ${subtleText}`}
					>
						iCloud
					</div>
					<div
						className={`${cardBg} rounded-[14px] overflow-hidden divide-y ${
							darkMode ? 'divide-[#38383a]' : 'divide-[#c6c6c8]/60'
						}`}
					>
						<button
							type="button"
							onClick={() => onSelectList('icloud')}
							className={`w-full px-4 py-3 flex items-center justify-between text-left active:scale-[0.99] transition ${rowHover}`}
						>
							<span className="flex items-center gap-3 min-w-0">
								<Cloud aria-hidden="true" className="w-5 h-5 text-ios-blue shrink-0" />
								<span className="text-[17px] font-normal truncate">All iCloud</span>
							</span>
							<span className="flex items-center gap-2 shrink-0">
								{activeList === 'icloud' && (
									<Check aria-hidden="true" className="w-4 h-4 text-ios-blue" />
								)}
								<span className={`text-[17px] ${subtleText}`}>{contactsCount}</span>
								<ChevronRight aria-hidden="true" className={`w-4 h-4 ${subtleText}`} />
							</span>
						</button>
						<button
							type="button"
							onClick={() => onSelectList('ilmi')}
							className={`w-full px-4 py-3 flex items-center justify-between text-left active:scale-[0.99] transition ${rowHover}`}
						>
							<span className="flex items-center gap-3 min-w-0">
								<Globe aria-hidden="true" className="w-5 h-5 text-ios-blue shrink-0" />
								<span className="text-[17px] font-normal truncate">iLmi Cloud</span>
							</span>
							<span className="flex items-center gap-2 shrink-0">
								{activeList === 'ilmi' && (
									<Check aria-hidden="true" className="w-4 h-4 text-ios-blue" />
								)}
								<span className={`text-[17px] ${subtleText}`}>{cloudUsersCount}</span>
								<ChevronRight aria-hidden="true" className={`w-4 h-4 ${subtleText}`} />
							</span>
						</button>
					</div>
				</div>
			</div>
		</div>
	);
}
