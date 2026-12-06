'use client';

import React from 'react';
import { SidebarSection } from './types';

interface FinderSidebarProps {
	sidebarSections: SidebarSection[];
	currentFolderId: string | null;
	navigateTo: (folderId: string | null) => void;
}

export const FinderSidebar: React.FC<FinderSidebarProps> = ({
	sidebarSections,
	currentFolderId,
	navigateTo,
}) => {
	return (
		<div className="sidebar w-44 sm:w-48 h-full bg-[#f5f5f7]/80 dark:bg-[#1e1e20]/85 backdrop-blur-xl border-r border-black/[0.08] dark:border-white/[0.08] px-2.5 pt-3 pb-2 overflow-y-auto shrink-0 flex flex-col">
			<div>
				{sidebarSections.map(section => (
					<div key={section.title} className="mb-4">
						<div className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 px-2 mb-1">
							{section.title}
						</div>
						<div className="space-y-0.5">
							{section.items.map(item => {
								const isActive = currentFolderId === item.folderId;
								return (
									<button
										key={item.id}
										type="button"
										onClick={() => navigateTo(item.folderId)}
										className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-xs font-medium transition-colors ${
											isActive
												? 'bg-black/[0.08] dark:bg-white/[0.12] text-gray-900 dark:text-white'
												: 'hover:bg-black/[0.04] dark:hover:bg-white/[0.06] text-gray-700 dark:text-gray-300'
										}`}
									>
										<span className="text-ios-blue shrink-0">
											{item.icon === 'home' && (
												<svg
													aria-hidden="true"
													className="w-3.5 h-3.5"
													viewBox="0 0 24 24"
													fill="none"
													stroke="currentColor"
													strokeWidth="2"
													strokeLinecap="round"
													strokeLinejoin="round"
												>
													<path d="M3 10.5L12 3l9 7.5" />
													<path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
												</svg>
											)}
											{item.icon === 'apps' && (
												<svg
													aria-hidden="true"
													className="w-3.5 h-3.5"
													viewBox="0 0 24 24"
													fill="none"
													stroke="currentColor"
													strokeWidth="2"
												>
													<rect x="3" y="3" width="7" height="7" rx="1.5" />
													<rect x="14" y="3" width="7" height="7" rx="1.5" />
													<rect x="14" y="14" width="7" height="7" rx="1.5" />
													<rect x="3" y="14" width="7" height="7" rx="1.5" />
												</svg>
											)}
											{item.icon === 'desktop' && (
												<svg
													aria-hidden="true"
													className="w-3.5 h-3.5"
													viewBox="0 0 24 24"
													fill="none"
													stroke="currentColor"
													strokeWidth="2"
												>
													<rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
													<line x1="8" y1="21" x2="16" y2="21" />
													<line x1="12" y1="17" x2="12" y2="21" />
												</svg>
											)}
											{item.icon === 'file-text' && (
												<svg
													aria-hidden="true"
													className="w-3.5 h-3.5"
													viewBox="0 0 24 24"
													fill="none"
													stroke="currentColor"
													strokeWidth="2"
												>
													<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
													<polyline points="14 2 14 8 20 8" />
													<line x1="16" y1="13" x2="8" y2="13" />
													<line x1="16" y1="17" x2="8" y2="17" />
												</svg>
											)}
											{item.icon === 'download' && (
												<svg
													aria-hidden="true"
													className="w-3.5 h-3.5"
													viewBox="0 0 24 24"
													fill="none"
													stroke="currentColor"
													strokeWidth="2"
												>
													<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
													<polyline points="7 10 12 15 17 10" />
													<line x1="12" y1="15" x2="12" y2="3" />
												</svg>
											)}
											{item.icon === 'image' && (
												<svg
													aria-hidden="true"
													className="w-3.5 h-3.5"
													viewBox="0 0 24 24"
													fill="none"
													stroke="currentColor"
													strokeWidth="2"
												>
													<rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
													<circle cx="8.5" cy="8.5" r="1.5" />
													<polyline points="21 15 16 10 5 21" />
												</svg>
											)}
										</span>
										<span className="truncate">{item.name}</span>
									</button>
								);
							})}
						</div>
					</div>
				))}
			</div>
		</div>
	);
};
