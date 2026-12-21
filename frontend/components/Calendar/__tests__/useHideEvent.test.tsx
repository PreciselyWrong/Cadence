import React from 'react';
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import EventCheck from '../EventCheck';
import { useHideEvent } from '../useHideEvent';
import { ToastProvider } from '../../Shared/ToastContext';
import {
    hideCalendarEvent,
    restoreCalendarEvent,
} from '../../../utils/calendarFeedsService';

jest.mock('react-i18next', () => {
    const t = (_key: string, text: string, vars = {}) =>
        Object.entries(vars).reduce(
            (out, [name, value]) => out.replace(`{{${name}}}`, String(value)),
            text
        );
    return { useTranslation: () => ({ t }) };
});

jest.mock('../../../utils/calendarFeedsService', () => ({
    hideCalendarEvent: jest.fn(),
    restoreCalendarEvent: jest.fn(),
}));

const hide = hideCalendarEvent as jest.Mock;
const restore = restoreCalendarEvent as jest.Mock;
const event = {
    title: 'Dentist',
    start: '2026-12-21T10:00:00.000Z',
    end: '2026-12-21T11:00:00.000Z',
    all_day: false,
};

const Page: React.FC<{ reload: () => void }> = ({ reload }) => {
    const hideEvent = useHideEvent(reload);
    return (
        <EventCheck title={event.title} onCheck={() => void hideEvent(event)} />
    );
};

describe('checking a calendar event off', () => {
    const reload = jest.fn();
    const check = async () => {
        render(
            <ToastProvider>
                <Page reload={reload} />
            </ToastProvider>
        );
        await act(async () => {
            fireEvent.click(screen.getByRole('checkbox', { name: /Dentist/ }));
        });
    };

    beforeEach(() => {
        jest.clearAllMocks();
        hide.mockResolvedValue({ uid: 'h1', ...event });
        restore.mockResolvedValue(undefined);
    });

    it('hides it, then brings it back with Undo', async () => {
        await check();
        expect(hide).toHaveBeenCalledWith(event);
        expect(reload).toHaveBeenCalledTimes(1);
        fireEvent.click(await screen.findByRole('button', { name: /undo/i }));
        await waitFor(() => expect(reload).toHaveBeenCalledTimes(2));
        expect(restore).toHaveBeenCalledWith('h1');
    });

    it('says so when the server refuses, and keeps the event', async () => {
        hide.mockRejectedValue(new Error('offline'));
        await check();
        expect(
            await screen.findByText('Could not update this event. Try again.')
        ).toBeInTheDocument();
        expect(reload).not.toHaveBeenCalled();
    });
});
