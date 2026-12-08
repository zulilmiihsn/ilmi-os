'use client';

import { useCallback, useMemo, useRef, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Plus, Search, X } from 'lucide-react';
import type { DirectoryUser } from '@/utils/ilmiCloud/protocol';
import {
	getFullName,
	getInitials,
	parseAvatarGradient,
	type Contact,
	type ContactSection,
} from './contactsStorage';
import type { ContactsActiveList } from './ContactsMobileListsView';

const ALPHABET_INDEX = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'.split('');

function renderContactListName(contact: Contact) {
	const first = contact.firstName.trim();
	const last = contact.lastName.trim();
	if (first && last) {
		return (
			<>
				<span className="font-normal">{first}</span> <span className="font-semibold">{last}</span>
			</>
		);
	}
	const single = first || last || contact.company.trim() || 'No Name';
	return <span className="font-semibold">{single}</span>;
}

interface SearchInputProps {
	inputId: string;
	searchQuery: string;
	onSearchChange: (value: string) => void;
	subtleText: string;
	searchBg: string;
}

function ContactsSearchInput({
	inputId,
	searchQuery,
	onSearchChange,
	subtleText,
	searchBg,
}: SearchInputProps) {
	return (
		<div className="relative">
			<Search
				aria-hidden="true"
				className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${subtleText}`}
			/>
			<input
				id={inputId}
				type="search"
				value={searchQuery}
				onChange={e => onSearchChange(e.target.value)}
				placeholder="Search"
				aria-label="Search contacts"
				className={`w-full h-9 rounded-[10px] pl-9 pr-8 text-[17px] @xl:text-[14px] outline-none appearance-none [&::-webkit-search-cancel-button]:hidden transition ${searchBg}`}
			/>
			{searchQuery.length > 0 && (
				<button
					type="button"
					onClick={() => onSearchChange('')}
					aria-label="Clear search"
					className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full ${subtleText} hover:opacity-80`}
				>
					<X aria-hidden="true" className="w-3.5 h-3.5" />
				</button>
			)}
		</div>
	);
}

interface MyCardRowProps {
	contact: Contact;
	isMobileLayout: boolean;
	isSelected: boolean;
	darkMode: boolean;
	dividerColor: string;
	subtleText: string;
	onSelect: (id: string) => void;
}

function MyCardRow({
	contact,
	isMobileLayout,
	isSelected,
	darkMode,
	dividerColor,
	subtleText,
	onSelect,
}: MyCardRowProps) {
	const [gradFrom, gradTo] = parseAvatarGradient(contact.avatarColor);
	return (
		<button
			type="button"
			onClick={() => onSelect(contact.id)}
			className={`w-full flex items-center gap-3 text-left transition active:scale-[0.99] ${
				isMobileLayout
					? `pl-4 pr-7 py-3 border-b ${dividerColor} ${
							darkMode ? 'hover:bg-[#1c1c1e]' : 'hover:bg-[#f2f2f7]'
						}`
					: `px-3 py-2.5 rounded-lg ${
							isSelected
								? 'bg-ios-blue text-white'
								: darkMode
									? 'hover:bg-white/[0.06]'
									: 'hover:bg-black/[0.05]'
						}`
			}`}
		>
			<div
				aria-hidden="true"
				className={`${
					isMobileLayout ? 'w-[52px] h-[52px] text-[19px]' : 'w-10 h-10 text-[15px]'
				} rounded-full shrink-0 flex items-center justify-center font-semibold text-white shadow-sm`}
				style={{
					backgroundImage: `linear-gradient(145deg, ${gradFrom}, ${gradTo})`,
				}}
			>
				{getInitials(contact)}
			</div>
			<div className="min-w-0 flex-1">
				<div className={`${isMobileLayout ? 'text-[18px]' : 'text-[14px]'} font-semibold truncate`}>
					{getFullName(contact)}
				</div>
				<div
					className={`${isMobileLayout ? 'text-[13px]' : 'text-[12px]'} ${
						isSelected ? 'text-white/80' : subtleText
					}`}
				>
					My Card
				</div>
			</div>
			{isMobileLayout && (
				<ChevronRight aria-hidden="true" className={`w-4 h-4 shrink-0 ${subtleText}`} />
			)}
		</button>
	);
}

interface ListEmptyStateProps {
	searchQuery: string;
	subtleText: string;
	onAddContact: () => void;
}

function ListEmptyState({ searchQuery, subtleText, onAddContact }: ListEmptyStateProps) {
	const hasQuery = searchQuery.trim().length > 0;
	return (
		<div className="px-6 py-12 text-center">
			<p className="text-[16px] font-semibold">{hasQuery ? 'No Results' : 'No Contacts'}</p>
			<p className={`text-[13px] mt-1 ${subtleText}`}>
				{hasQuery
					? `No contacts matched "${searchQuery.trim()}".`
					: 'Tap + to add your first contact.'}
			</p>
			{!hasQuery && (
				<button
					type="button"
					onClick={onAddContact}
					className="mt-4 px-4 py-1.5 rounded-full bg-ios-blue text-white text-[13px] font-medium hover:opacity-90 active:scale-[0.98] transition"
				>
					Add Contact
				</button>
			)}
		</div>
	);
}

export interface ContactsMobileListPaneProps {
	darkMode: boolean;
	listBg: string;
	dividerColor: string;
	subtleText: string;
	searchBg: string;
	activeList: ContactsActiveList;
	searchQuery: string;
	myCard: Contact | null;
	cloudUsers: readonly DirectoryUser[];
	sections: readonly ContactSection[];
	banner: ReactNode;
	onSearchChange: (value: string) => void;
	onOpenLists: () => void;
	onAddContact: () => void;
	onSelectContact: (id: string) => void;
	onSelectCloudUser: (handle: string) => void;
}

export function ContactsMobileListPane({
	darkMode,
	listBg,
	dividerColor,
	subtleText,
	searchBg,
	activeList,
	searchQuery,
	myCard,
	cloudUsers,
	sections,
	banner,
	onSearchChange,
	onOpenLists,
	onAddContact,
	onSelectContact,
	onSelectCloudUser,
}: ContactsMobileListPaneProps) {
	const mobileSectionRefs = useRef<Map<string, HTMLDivElement>>(new Map());

	const availableLetters = useMemo(
		() => new Set(sections.map(section => section.letter)),
		[sections]
	);

	const handleJumpToLetter = useCallback((letter: string) => {
		const el = mobileSectionRefs.current.get(letter);
		if (el) {
			el.scrollIntoView({ behavior: 'smooth', block: 'start' });
		}
	}, []);

	return (
		<div className={`motion-fast-enter relative flex flex-col flex-1 min-h-0 ${listBg}`}>
			{/* iOS 26 Top Nav Row + Large Title Header */}
			<div className={`shrink-0 px-4 pt-2 pb-2.5 border-b ${dividerColor} ${listBg}`}>
				<div className="flex items-center justify-between h-9">
					<button
						type="button"
						onClick={onOpenLists}
						className="inline-flex items-center gap-0.5 -ml-1.5 py-1 pr-2 text-ios-blue text-[17px] font-normal hover:opacity-75 active:scale-[0.98] transition"
					>
						<ChevronLeft aria-hidden="true" className="w-5 h-5" strokeWidth={2.2} />
						<span>Lists</span>
					</button>
					<button
						type="button"
						onClick={onAddContact}
						aria-label="Add Contact"
						className="ios-glass-circle w-9 h-9 rounded-full flex items-center justify-center text-ios-blue active:scale-[0.94] transition"
					>
						<Plus aria-hidden="true" size={20} strokeWidth={2.2} />
					</button>
				</div>
				<h1 className="text-ios-large-title tracking-tight mt-0.5 mb-2">
					{activeList === 'ilmi'
						? 'iLmi Cloud'
						: activeList === 'icloud'
							? 'All iCloud'
							: 'Contacts'}
				</h1>
				<ContactsSearchInput
					inputId="contacts-search-mobile"
					searchQuery={searchQuery}
					onSearchChange={onSearchChange}
					subtleText={subtleText}
					searchBg={searchBg}
				/>
			</div>

			{banner}

			{/* Scrollable My Card + Live iLmi Directory + Full-bleed Alphabetical Sections */}
			<div className="relative flex-1 min-h-0 flex flex-col">
				<div className="flex-1 min-h-0 overflow-y-auto pb-[max(env(safe-area-inset-bottom),2rem)]">
					{activeList !== 'ilmi' && myCard && (
						<MyCardRow
							contact={myCard}
							isMobileLayout={true}
							isSelected={false}
							darkMode={darkMode}
							dividerColor={dividerColor}
							subtleText={subtleText}
							onSelect={onSelectContact}
						/>
					)}

					{cloudUsers.length > 0 && (
						<div>
							<div
								className={`sticky top-0 z-10 w-full h-[28px] flex items-center justify-between px-4 text-[13px] font-bold border-b ${
									darkMode
										? 'bg-[#1c1c1e] text-ios-blue border-[#38383a]/70'
										: 'bg-[#f2f2f7] text-ios-blue border-[#c6c6c8]/50'
								}`}
							>
								<span>iLmi Cloud (@ilmi.os)</span>
								<span className="text-[11px] font-medium opacity-75">
									{cloudUsers.filter(u => u.online).length} online
								</span>
							</div>
							<div>
								{cloudUsers.map(user => (
									<button
										key={user.handle}
										type="button"
										onClick={() => onSelectCloudUser(user.handle)}
										className={`w-full pl-4 pr-7 py-2.5 flex items-center justify-between text-left border-b ${dividerColor} transition active:scale-[0.99] ${
											darkMode ? 'hover:bg-[#1c1c1e]' : 'hover:bg-[#f2f2f7]'
										}`}
									>
										<div className="flex items-center gap-2.5 min-w-0">
											<span
												aria-hidden="true"
												className={`w-2 h-2 rounded-full shrink-0 ${
													user.online ? 'bg-ios-green' : 'bg-[#8e8e93]/50'
												}`}
											/>
											<div className="min-w-0">
												<div className="text-[16px] font-medium truncate">{user.displayName}</div>
												<div className={`text-[12px] font-mono truncate ${subtleText}`}>
													@{user.handle}
												</div>
											</div>
										</div>
										<ChevronRight aria-hidden="true" className={`w-4 h-4 shrink-0 ${subtleText}`} />
									</button>
								))}
							</div>
						</div>
					)}

					{activeList === 'ilmi' ? (
						cloudUsers.length === 0 ? (
							<ListEmptyState
								searchQuery={searchQuery}
								subtleText={subtleText}
								onAddContact={onAddContact}
							/>
						) : null
					) : sections.length === 0 && !myCard && cloudUsers.length === 0 ? (
						<ListEmptyState
							searchQuery={searchQuery}
							subtleText={subtleText}
							onAddContact={onAddContact}
						/>
					) : (
						<div>
							{sections.map(section => (
								<div
									key={section.letter}
									ref={node => {
										if (node) {
											mobileSectionRefs.current.set(section.letter, node);
										} else {
											mobileSectionRefs.current.delete(section.letter);
										}
									}}
								>
									<div
										className={`sticky top-0 z-10 w-full h-[28px] flex items-center px-4 text-[15px] font-bold border-b ${
											darkMode
												? 'bg-[#1c1c1e] text-white/90 border-[#38383a]/70'
												: 'bg-[#f2f2f7] text-[#1c1c1e] border-[#c6c6c8]/50'
										}`}
									>
										{section.letter}
									</div>
									<div>
										{section.contacts.map((contact, idx) => {
											const isLast = idx === section.contacts.length - 1;
											return (
												<button
													key={contact.id}
													type="button"
													onClick={() => onSelectContact(contact.id)}
													className={`relative w-full pl-4 pr-7 py-2.5 flex items-center justify-between text-left transition active:scale-[0.99] ${
														darkMode ? 'hover:bg-[#1c1c1e]' : 'hover:bg-[#f2f2f7]'
													}`}
												>
													<span className="text-[17px] leading-[22px] truncate">
														{renderContactListName(contact)}
													</span>
													{!isLast && (
														<span
															aria-hidden="true"
															className={`pointer-events-none absolute bottom-0 left-4 right-0 h-px ${
																darkMode ? 'bg-[#38383a]' : 'bg-[#c6c6c8]/70'
															}`}
														/>
													)}
												</button>
											);
										})}
									</div>
								</div>
							))}
						</div>
					)}
				</div>

				{/* Overlaid Right-edge A-Z Quick-Jump Index */}
				{activeList !== 'ilmi' && sections.length > 0 && (
					<nav
						aria-label="Alphabetical index"
						className="absolute right-1 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center justify-center"
					>
						{ALPHABET_INDEX.map(letter => {
							const hasSection = availableLetters.has(letter);
							return (
								<button
									key={letter}
									type="button"
									disabled={!hasSection}
									onClick={() => handleJumpToLetter(letter)}
									className={`w-4 h-[14px] text-[10px] leading-none font-semibold flex items-center justify-center rounded transition ${
										hasSection
											? 'text-ios-blue hover:bg-ios-blue/15'
											: 'text-[#8e8e93]/35 cursor-default'
									}`}
								>
									{letter}
								</button>
							);
						})}
					</nav>
				)}
			</div>
		</div>
	);
}

export interface ContactsDesktopSidebarProps {
	darkMode: boolean;
	sidebarBg: string;
	dividerColor: string;
	subtleText: string;
	searchBg: string;
	searchQuery: string;
	totalContactsCount: number;
	selectedId: string | null;
	selectedCloudHandle: string | null;
	myCard: Contact | null;
	cloudUsers: readonly DirectoryUser[];
	sections: readonly ContactSection[];
	onSearchChange: (value: string) => void;
	onAddContact: () => void;
	onSelectContact: (id: string) => void;
	onSelectCloudUser: (handle: string) => void;
}

export function ContactsDesktopSidebar({
	darkMode,
	sidebarBg,
	dividerColor,
	subtleText,
	searchBg,
	searchQuery,
	totalContactsCount,
	selectedId,
	selectedCloudHandle,
	myCard,
	cloudUsers,
	sections,
	onSearchChange,
	onAddContact,
	onSelectContact,
	onSelectCloudUser,
}: ContactsDesktopSidebarProps) {
	return (
		<aside className={`w-[260px] shrink-0 flex flex-col min-h-0 border-r ${sidebarBg}`}>
			<div className={`px-3 pt-3 pb-2.5 border-b ${dividerColor} space-y-2.5`}>
				<div className="flex items-center justify-between">
					<h1 className="text-[18px] font-bold tracking-tight">Contacts</h1>
					<button
						type="button"
						onClick={onAddContact}
						aria-label="Add Contact"
						className={`w-7 h-7 rounded-md flex items-center justify-center text-ios-blue transition active:scale-[0.95] ${
							darkMode ? 'hover:bg-white/10' : 'hover:bg-black/5'
						}`}
					>
						<Plus aria-hidden="true" className="w-4 h-4" strokeWidth={2.4} />
					</button>
				</div>
				<ContactsSearchInput
					inputId="contacts-search-desktop"
					searchQuery={searchQuery}
					onSearchChange={onSearchChange}
					subtleText={subtleText}
					searchBg={searchBg}
				/>
			</div>

			<div className="flex-1 min-h-0 overflow-y-auto px-2 py-2 space-y-2">
				{myCard && (
					<div className={`pb-2 border-b ${dividerColor}`}>
						<MyCardRow
							contact={myCard}
							isMobileLayout={false}
							isSelected={selectedId === myCard.id && !selectedCloudHandle}
							darkMode={darkMode}
							dividerColor={dividerColor}
							subtleText={subtleText}
							onSelect={onSelectContact}
						/>
					</div>
				)}

				{cloudUsers.length > 0 && (
					<div className={`pb-2 border-b ${dividerColor} space-y-1`}>
						<div className="px-2.5 py-0.5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-ios-blue">
							<span>iLmi Cloud</span>
							<span className="font-normal opacity-80">
								{cloudUsers.filter(u => u.online).length} online
							</span>
						</div>
						<div className="space-y-0.5">
							{cloudUsers.map(user => {
								const isSelected = selectedCloudHandle === user.handle;
								return (
									<button
										key={user.handle}
										type="button"
										onClick={() => onSelectCloudUser(user.handle)}
										className={`w-full px-2.5 py-1.5 rounded-md text-left transition active:scale-[0.99] flex items-center justify-between gap-2 ${
											isSelected
												? 'bg-ios-blue text-white font-medium'
												: darkMode
													? 'text-white/90 hover:bg-white/[0.06]'
													: 'text-[#1c1c1e] hover:bg-black/[0.05]'
										}`}
									>
										<span className="flex items-center gap-2 min-w-0">
											<span
												aria-hidden="true"
												className={`w-1.5 h-1.5 rounded-full shrink-0 ${
													user.online
														? isSelected
															? 'bg-white'
															: 'bg-ios-green'
														: 'bg-[#8e8e93]/60'
												}`}
											/>
											<span className="text-[13px] truncate">{user.displayName}</span>
										</span>
										<span
											className={`text-[10px] font-mono shrink-0 ${
												isSelected ? 'text-white/80' : subtleText
											}`}
										>
											@{user.handle}
										</span>
									</button>
								);
							})}
						</div>
					</div>
				)}

				{sections.length === 0 && !myCard ? (
					<ListEmptyState
						searchQuery={searchQuery}
						subtleText={subtleText}
						onAddContact={onAddContact}
					/>
				) : (
					<div className="space-y-2">
						{sections.map(section => (
							<div key={section.letter}>
								<div
									className={`px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${subtleText}`}
								>
									{section.letter}
								</div>
								<div className="space-y-0.5 mt-0.5">
									{section.contacts.map(contact => {
										const isSelected = selectedId === contact.id && !selectedCloudHandle;
										return (
											<button
												key={contact.id}
												type="button"
												onClick={() => onSelectContact(contact.id)}
												className={`w-full px-2.5 py-1.5 rounded-md text-left text-[14px] truncate transition active:scale-[0.99] ${
													isSelected
														? 'bg-ios-blue text-white font-medium'
														: darkMode
															? 'text-white/90 hover:bg-white/[0.06]'
															: 'text-[#1c1c1e] hover:bg-black/[0.05]'
												}`}
											>
												{getFullName(contact)}
											</button>
										);
									})}
								</div>
							</div>
						))}
					</div>
				)}
			</div>

			<div className={`px-3 py-2 border-t text-[11px] text-center ${dividerColor} ${subtleText}`}>
				{totalContactsCount} {totalContactsCount === 1 ? 'Card' : 'Cards'}
			</div>
		</aside>
	);
}
