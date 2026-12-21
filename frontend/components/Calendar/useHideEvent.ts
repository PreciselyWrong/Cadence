import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../Shared/ToastContext';
import {
    EventToHide,
    hideCalendarEvent,
    restoreCalendarEvent,
} from '../../utils/calendarFeedsService';

/**
 * Checks off a calendar event: it leaves every page of Cadence, its calendar
 * is untouched, and « Undo » brings it back. `reload` reads the events again.
 */
export const useHideEvent = (reload: () => void) => {
    const { t } = useTranslation();
    const { showErrorToast, showUndoToast } = useToast();
    return useCallback(
        async (event: EventToHide) => {
            const failed = () =>
                showErrorToast(
                    t(
                        'calendar.hidden.error',
                        'Could not update this event. Try again.'
                    )
                );
            try {
                const hidden = await hideCalendarEvent(event);
                reload();
                showUndoToast(
                    t('calendar.hidden.done', 'Event done, hidden here'),
                    () => {
                        restoreCalendarEvent(hidden.uid)
                            .then(reload)
                            .catch(failed);
                    }
                );
            } catch {
                failed();
            }
        },
        [reload, showErrorToast, showUndoToast, t]
    );
};
