import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../Shared/ToastContext';
import { useStore } from '../../store/useStore';
import { loadInboxItemsToStore } from '../../utils/inboxService';
import { watchDataChanges } from '../../utils/liveUpdates';
import { startVisiblePolling } from '../../utils/visiblePolling';

const POLL_MS = 15000;

const reloadInbox = () => {
    const count = useStore.getState().inboxStore.inboxItems.length;
    loadInboxItemsToStore(false, count).catch(console.error);
};

/**
 * Keeps the inbox in the store current while Plan is open: loaded once, read
 * again at once when something changes elsewhere (live stream), and every
 * 15 s as a fallback while the tab is visible, with a toast for items that arrived from Telegram.
 */
export const useInboxPolling = (): void => {
    const { t } = useTranslation();
    const { showSuccessToast } = useToast();

    useEffect(() => {
        loadInboxItemsToStore(true).catch(console.error);
        const stopPolling = startVisiblePolling(reloadInbox, POLL_MS);
        const stopLive = watchDataChanges(reloadInbox);

        const onArrived = (
            event: CustomEvent<{ count: number; firstItemContent: string }>
        ) => {
            const { count, firstItemContent } = event.detail;
            if (count <= 0) return;
            showSuccessToast(
                t(
                    'inbox.newTelegramItem',
                    'New item from Telegram: {{content}}',
                    {
                        content: firstItemContent,
                    }
                )
            );
            if (count > 1) {
                showSuccessToast(
                    t(
                        'inbox.multipleNewItems',
                        '{{count}} more new items added',
                        {
                            count: count - 1,
                        }
                    )
                );
            }
        };
        window.addEventListener(
            'inboxItemsUpdated',
            onArrived as EventListener
        );
        return () => {
            stopPolling();
            stopLive();
            window.removeEventListener(
                'inboxItemsUpdated',
                onArrived as EventListener
            );
        };
    }, [t, showSuccessToast]);
};
