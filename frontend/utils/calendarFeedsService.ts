import {
    handleAuthResponse,
    getDefaultHeaders,
    getPostHeadersWithCsrf,
} from './authUtils';
import { getApiPath } from '../config/paths';

export interface CalendarFeed {
    uid: string;
    name: string;
    url_host: string;
    color: string | null;
    last_fetched_at: string | null;
    last_error: string | null;
    show_on_calendar: boolean;
}

export interface CalendarEvent {
    uid: string;
    title: string;
    all_day: boolean;
    busy: boolean;
    start: string;
    end: string;
    start_minute: number | null;
    end_minute: number | null;
    feed_uid: string;
    feed_name: string;
    // A timed task drawn on the day: the page can move it, unlike an event.
    task_uid?: string;
    color: string | null;
    // Set on events of a connected Google calendar (fork).
    source?: 'google';
    calendar_uid?: string;
    event_id?: string;
    editable?: boolean;
    location?: string | null;
    description?: string | null;
    html_link?: string | null;
    recurring?: boolean;
}

export interface CalendarRangeEvent extends CalendarEvent {
    date: string;
}

export interface CalendarRangeResponse {
    start: string;
    end: string;
    events: CalendarRangeEvent[];
    errors: { feed_uid: string; message: string }[];
}

export interface CalendarEventsResponse {
    date: string;
    events: CalendarEvent[];
    errors: { feed_uid: string; message: string }[];
}

export const fetchCalendarFeeds = async (): Promise<CalendarFeed[]> => {
    const response = await fetch(getApiPath('calendar-feeds'), {
        credentials: 'include',
        headers: getDefaultHeaders(),
    });
    await handleAuthResponse(response, 'Failed to load calendars.');
    const data = await response.json();
    return data.feeds;
};

export const createCalendarFeed = async (data: {
    name: string;
    url: string;
    color?: string | null;
}): Promise<CalendarFeed> => {
    const response = await fetch(getApiPath('calendar-feeds'), {
        method: 'POST',
        credentials: 'include',
        headers: await getPostHeadersWithCsrf(),
        body: JSON.stringify(data),
    });
    await handleAuthResponse(response, 'Could not add that calendar.');
    const body = await response.json();
    return body.feed;
};

export const updateCalendarFeed = async (
    uid: string,
    data: {
        name?: string;
        url?: string;
        color?: string | null;
        show_on_calendar?: boolean;
    }
): Promise<CalendarFeed> => {
    const response = await fetch(
        getApiPath(`calendar-feeds/${encodeURIComponent(uid)}`),
        {
            method: 'PATCH',
            credentials: 'include',
            headers: await getPostHeadersWithCsrf(),
            body: JSON.stringify(data),
        }
    );
    await handleAuthResponse(response, 'Could not update that calendar.');
    const body = await response.json();
    return body.feed;
};

export const deleteCalendarFeed = async (uid: string): Promise<void> => {
    const response = await fetch(
        getApiPath(`calendar-feeds/${encodeURIComponent(uid)}`),
        {
            method: 'DELETE',
            credentials: 'include',
            headers: await getPostHeadersWithCsrf(),
        }
    );
    await handleAuthResponse(response, 'Could not remove that calendar.');
};

export const fetchCalendarEvents = async (
    date?: string,
    options: { refresh?: boolean } = {}
): Promise<CalendarEventsResponse> => {
    const params = new URLSearchParams();
    if (date) params.set('date', date);
    if (options.refresh) params.set('refresh', '1');
    const query = params.toString() ? `?${params.toString()}` : '';
    const response = await fetch(getApiPath(`calendar-feeds/events${query}`), {
        credentials: 'include',
        headers: getDefaultHeaders(),
    });
    await handleAuthResponse(response, 'Failed to load calendar events.');
    return response.json();
};

export const fetchCalendarEventsRange = async (
    start: string,
    end: string
): Promise<CalendarRangeResponse> => {
    const query = `?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`;
    const response = await fetch(getApiPath(`calendar-feeds/events${query}`), {
        credentials: 'include',
        headers: getDefaultHeaders(),
    });
    await handleAuthResponse(response, 'Failed to load calendar events.');
    return response.json();
};

// One occurrence checked off: hidden in Cadence, untouched in its calendar.
export type EventToHide = Pick<
    CalendarEvent,
    'title' | 'start' | 'end' | 'all_day'
>;

export interface HiddenEvent extends EventToHide {
    uid: string;
}

export const fetchHiddenEvents = async (): Promise<HiddenEvent[]> => {
    const response = await fetch(getApiPath('calendar-feeds/hidden-events'), {
        credentials: 'include',
        headers: getDefaultHeaders(),
    });
    await handleAuthResponse(response, 'Failed to load hidden events.');
    const data = await response.json();
    return data.events;
};

export const hideCalendarEvent = async ({
    title,
    start,
    end,
    all_day,
}: EventToHide): Promise<HiddenEvent> => {
    const response = await fetch(getApiPath('calendar-feeds/hidden-events'), {
        method: 'POST',
        credentials: 'include',
        headers: await getPostHeadersWithCsrf(),
        body: JSON.stringify({ title, start, end, all_day }),
    });
    await handleAuthResponse(response, 'Could not hide that event.');
    const data = await response.json();
    return data.event;
};

export const restoreCalendarEvent = async (uid: string): Promise<void> => {
    const response = await fetch(
        getApiPath(`calendar-feeds/hidden-events/${encodeURIComponent(uid)}`),
        {
            method: 'DELETE',
            credentials: 'include',
            headers: await getPostHeadersWithCsrf(),
        }
    );
    await handleAuthResponse(response, 'Could not show that event again.');
};
