import { memo, useMemo } from 'react';
import { SortableContext, horizontalListSortingStrategy } from '@dnd-kit/sortable';
import SortableAppIcon from './SortableAppIcon';
import type { AppMetadata } from '../../../types';

interface HomeScreenDockProps {
	apps: AppMetadata[];
	onAppClick: (appId: string) => void;
	isEditing?: boolean;
}

function HomeScreenDock({ apps, onAppClick, isEditing }: HomeScreenDockProps) {
	const itemIds = useMemo(() => apps.map(app => app.id), [apps]);

	return (
		<div className="ios-dock ios-glass-dock fixed bottom-[max(env(safe-area-inset-bottom),0.75rem)] left-3 right-3 h-[86px] flex items-center justify-around px-3.5 z-20 rounded-[32px]">
			<SortableContext items={itemIds} strategy={horizontalListSortingStrategy}>
				{apps.map(app => (
					<SortableAppIcon
						key={app.id}
						id={app.id}
						app={app}
						onClick={onAppClick}
						isDock={true}
						isEditing={isEditing}
						className="w-[60px] h-[60px]"
					/>
				))}
			</SortableContext>
		</div>
	);
}

export default memo(HomeScreenDock);
