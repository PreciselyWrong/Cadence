import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { format, parseISO } from 'date-fns';
import { useToast } from '../Shared/ToastContext';
import Button from '../Shared/ui/Button';
import { getCurrentLocale } from '../../utils/dateUtils';
import {
    fetchHiddenEvents,
    HiddenEvent,
    restoreCalendarEvent,
} from '../../utils/calendarFeedsService';

const whenOf = (event: HiddenEvent) =>
    format(parseISO(event.start), event.all_day ? 'PPP' : 'PPP p', {
        locale: getCurrentLocale(),
    });

// The events checked off on the web, each with a way back. Nothing is shown
// while there is none.
const HiddenEventsSection: React.FC = () => {
    const { t } = useTranslation();
    const { showErrorToast } = useToast();
    const [events, setEvents] = useState<HiddenEvent[]>([]);

    useEffect(() => {
        fetchHiddenEvents()
            .then(setEvents)
            .catch(() => setEvents([]));
    }, []);

    const restore = async (uid: string) => {
        try {
            await restoreCalendarEvent(uid);
            setEvents((list) => list.filter((event) => event.uid !== uid));
        } catch {
            showErrorToast(
                t(
                    'calendar.hidden.error',
                    'Could not update this event. Try again.'
                )
            );
        }
    };

    if (events.length === 0) return null;
    return (
        <section className="mt-8" aria-labelledby="hidden-events-title">
            <h4 id="hidden-events-title" className="text-title-m font-semibold">
                {t('calendar.hidden.title', 'Hidden events')}
            </h4>
            <ul className="mt-2 max-h-80 divide-y divide-outline-variant/50 overflow-y-auto">
                {events.map((event) => (
                    <li
                        key={event.uid}
                        className="flex items-center gap-3 py-2"
                    >
                        <span className="min-w-0 flex-1">
                            <span className="block truncate text-body-m font-medium">
                                {event.title}
                            </span>
                            <span className="block text-label-m text-surface-on-variant">
                                {whenOf(event)}
                            </span>
                        </span>
                        <Button
                            variant="secondary"
                            onClick={() => void restore(event.uid)}
                        >
                            {t('calendar.hidden.restore', 'Show again')}
                        </Button>
                    </li>
                ))}
            </ul>
        </section>
    );
};

export default HiddenEventsSection;
