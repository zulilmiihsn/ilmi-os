'use client';

import { memo } from 'react';
import { triggerHaptic } from '@/utils/haptic';

interface HomeScreenPaginationProps {
	currentPage: number;
	totalPages?: number;
	visible: boolean;
	onPageChange?: (page: number) => void;
}

function HomeScreenPagination({
	currentPage,
	totalPages = 2,
	visible,
	onPageChange,
}: HomeScreenPaginationProps) {
	if (!visible) return null;

	return (
		<div className="absolute bottom-[calc(max(env(safe-area-inset-bottom),0.5rem)+108px)] left-0 right-0 flex justify-center z-20 pointer-events-none">
			<div className="ios-glass-wallpaper pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full">
				{Array.from({ length: totalPages }).map((_, index) => {
					const isCurrent = currentPage === index;
					return (
						<button
							key={index}
							type="button"
							onClick={() => {
								if (!isCurrent) {
									triggerHaptic('light');
									onPageChange?.(index);
								}
							}}
							aria-label={`Page ${index + 1}${isCurrent ? ' (current)' : ''}`}
							aria-current={isCurrent ? 'page' : undefined}
							className={`w-[7px] h-[7px] rounded-full bg-white transition-[opacity,transform] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer border-0 p-0 active:scale-90 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-ios-blue ${
								isCurrent ? 'opacity-100 scale-110' : 'opacity-45 hover:opacity-75 scale-100'
							}`}
						/>
					);
				})}
			</div>
		</div>
	);
}

export default memo(HomeScreenPagination);
