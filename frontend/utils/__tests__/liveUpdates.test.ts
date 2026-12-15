import { watchDataChanges, watchDayChange } from '../liveUpdates';

class FakeEventSource {
    static last: FakeEventSource;
    listeners = new Map<string, Array<() => void>>();
    closed = false;
    constructor() {
        FakeEventSource.last = this;
    }
    addEventListener(name: string, fn: () => void) {
        this.listeners.set(name, [...(this.listeners.get(name) ?? []), fn]);
    }
    emit(name: string) {
        (this.listeners.get(name) ?? []).forEach((fn) => fn());
    }
    close() {
        this.closed = true;
    }
}

beforeAll(() => {
    (window as unknown as { EventSource: unknown }).EventSource =
        FakeEventSource;
});

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('watchDataChanges', () => {
    it('refreshes once for a burst of server changes', () => {
        const onChange = jest.fn();
        const stop = watchDataChanges(onChange);
        FakeEventSource.last.emit('changed');
        FakeEventSource.last.emit('changed');
        jest.advanceTimersByTime(400);
        expect(onChange).toHaveBeenCalledTimes(1);
        stop();
        expect(FakeEventSource.last.closed).toBe(true);
    });

    it('refreshes when the window is focused again, even if it never hid', () => {
        const onChange = jest.fn();
        const stop = watchDataChanges(onChange);
        window.dispatchEvent(new Event('focus'));
        jest.advanceTimersByTime(400);
        expect(onChange).toHaveBeenCalledTimes(1);
        stop();
    });

    it('refreshes after the stream reconnects, since changes were missed', () => {
        const onChange = jest.fn();
        const stop = watchDataChanges(onChange);
        const stream = FakeEventSource.last;
        stream.emit('open');
        jest.advanceTimersByTime(400);
        expect(onChange).not.toHaveBeenCalled();
        stream.emit('error');
        stream.emit('open');
        jest.advanceTimersByTime(400);
        expect(onChange).toHaveBeenCalledTimes(1);
        stop();
    });
});

describe('watchDataChanges while typing', () => {
    it('waits until the field is left, so a reload never eats what is being typed', () => {
        const input = document.createElement('input');
        document.body.appendChild(input);
        input.focus();
        const onChange = jest.fn();
        const stop = watchDataChanges(onChange);
        FakeEventSource.last.emit('changed');
        jest.advanceTimersByTime(400);
        expect(onChange).not.toHaveBeenCalled();
        input.blur();
        jest.advanceTimersByTime(400);
        expect(onChange).toHaveBeenCalledTimes(1);
        stop();
        input.remove();
    });
});

describe('watchDayChange', () => {
    it('reports the new day when midnight passes with the window open', () => {
        jest.setSystemTime(new Date(2026, 11, 14, 23, 59, 30));
        const onNewDay = jest.fn();
        const stop = watchDayChange(onNewDay);
        jest.advanceTimersByTime(60_000);
        expect(onNewDay).toHaveBeenCalledWith('2026-12-15');
        jest.advanceTimersByTime(60_000);
        expect(onNewDay).toHaveBeenCalledTimes(1);
        stop();
    });
});
