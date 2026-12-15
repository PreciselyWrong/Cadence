import { getApiPath } from '../config/paths';
import { todayInUserTimezone } from './dateUtils';

// One live stream per window (GET /api/notifications/stream), shared by every
// listener and closed when the last one leaves.

type Handler = () => void;

const handlers = new Map<string, Set<Handler>>();
let source: EventSource | null = null;
let lostConnection = false;

const fire = (name: string) => {
    for (const handler of [...(handlers.get(name) ?? [])]) handler();
};

const open = (): EventSource | null => {
    if (source) return source;
    if (typeof window === 'undefined' || !('EventSource' in window)) {
        return null;
    }
    source = new EventSource(getApiPath('notifications/stream'), {
        withCredentials: true,
    });
    for (const name of handlers.keys()) {
        source.addEventListener(name, () => fire(name));
    }
    source.addEventListener('error', () => {
        lostConnection = true;
    });
    // Changes made while the stream was down (sleep, network) were missed.
    source.addEventListener('open', () => {
        if (lostConnection) fire('changed');
        lostConnection = false;
    });
    return source;
};

export function onLiveEvent(name: string, handler: Handler): () => void {
    const isNew = !handlers.has(name);
    if (isNew) handlers.set(name, new Set());
    handlers.get(name)!.add(handler);
    if (!source) open();
    else if (isNew) source.addEventListener(name, () => fire(name));
    return () => {
        handlers.get(name)?.delete(handler);
        if ([...handlers.values()].every((set) => set.size === 0)) {
            source?.close();
            source = null;
            handlers.clear();
        }
    };
}

const CHANGE_DEBOUNCE_MS = 300;

// A field, a text area or the outline editor holding the cursor.
const isTyping = (): boolean => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return false;
    return (
        el.isContentEditable ||
        el.tagName === 'TEXTAREA' ||
        (el.tagName === 'INPUT' &&
            !['checkbox', 'radio', 'button', 'submit'].includes(
                (el as HTMLInputElement).type
            ))
    );
};

// Calls `onChange` when the user's data may have changed elsewhere: another
// device or agent wrote (live stream), or the window comes back into use.
// Visibility alone is not enough: a desktop window left open never hides.
// While the user types, the reload waits until the field is left: reading
// the page again must never replace what is being written.
export function watchDataChanges(onChange: Handler): () => void {
    let timer: number | undefined;
    let waiting = false;
    const fire = () => {
        if (!isTyping()) {
            onChange();
            return;
        }
        if (waiting) return;
        waiting = true;
        document.addEventListener('focusout', onLeave);
    };
    const onLeave = () => {
        waiting = false;
        document.removeEventListener('focusout', onLeave);
        schedule();
    };
    const schedule = () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(fire, CHANGE_DEBOUNCE_MS);
    };
    const onVisible = () => {
        if (document.visibilityState === 'visible') schedule();
    };
    const off = onLiveEvent('changed', schedule);
    window.addEventListener('focus', schedule);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
        off();
        window.clearTimeout(timer);
        document.removeEventListener('focusout', onLeave);
        window.removeEventListener('focus', schedule);
        document.removeEventListener('visibilitychange', onVisible);
    };
}

const DAY_CHECK_MS = 60_000;

// Calls `onNewDay` with the new date when the user's day turns over while
// the window stays open (a PC left on overnight), or on waking from sleep.
export function watchDayChange(onNewDay: (today: string) => void): () => void {
    let last = todayInUserTimezone();
    const check = () => {
        const today = todayInUserTimezone();
        if (today === last) return;
        last = today;
        onNewDay(today);
    };
    const timer = window.setInterval(check, DAY_CHECK_MS);
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
        window.clearInterval(timer);
        window.removeEventListener('focus', check);
        document.removeEventListener('visibilitychange', check);
    };
}
