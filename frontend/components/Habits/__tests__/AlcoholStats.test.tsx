import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import AlcoholStats from '../AlcoholStats';
import { detail } from './fixtures';
import { addDays } from '../../../utils/cadenceHabitUtils';
import type { AlcoholConsumption } from '../../../utils/cadenceHabitsService';

jest.mock('react-i18next', () => jest.requireActual('./testI18n').mockI18n);

const today = '2026-12-09';
const drink = (back: number, drinks: number | null): AlcoholConsumption => ({
    uid: `c-${back}`,
    habit_uid: 'h1',
    local_date: addDays(today, -back),
    observed_zone_id: 'UTC',
    standard_drinks: drinks,
    follow_up_date: null,
    follow_up_notified: false,
    observed_at: null,
});

const alcoholHabit = (consumptions: AlcoholConsumption[]) =>
    detail({
        abstinence_profile: 'ALCOHOL',
        abstinence_started_at: `${addDays(today, -200)}T08:00:00Z`,
        starts_on: addDays(today, -200),
        alcohol_consumptions: consumptions,
    });

const metric = (id: string) =>
    within(screen.getByTestId(`alcohol-metric-${id}`)).getByRole('definition');

describe('AlcoholStats', () => {
    it('weighs the 90-day period by drinks', () => {
        render(
            <AlcoholStats
                habit={alcoholHabit([
                    drink(3, 2),
                    drink(6, 6),
                    drink(10, null),
                ])}
                today={today}
                timezone="UTC"
            />
        );

        expect(metric('drinking-days')).toHaveTextContent('3 / 90');
        expect(metric('total')).toHaveTextContent('8');
        expect(metric('per-week')).toHaveTextContent('0.6');
        expect(metric('average')).toHaveTextContent('4');
        expect(metric('peak')).toHaveTextContent('6');

        const bands = screen.getByTestId('alcohol-intensity-breakdown');
        expect(within(bands).getByText('1 or 2 drinks')).toBeInTheDocument();
        expect(within(bands).getByText('5 drinks or more')).toBeInTheDocument();
        expect(
            within(bands).getByText('Amount to specify')
        ).toBeInTheDocument();
        expect(within(bands).queryByText('3 or 4 drinks')).toBeNull();

        expect(screen.getAllByTestId('alcohol-calendar-cell')).toHaveLength(90);
    });

    it('compares with the previous period and switches period', () => {
        render(
            <AlcoholStats
                habit={alcoholHabit([drink(3, 1), drink(40, 14)])}
                today={today}
                timezone="UTC"
            />
        );

        fireEvent.click(screen.getByRole('tab', { name: '30 days' }));

        expect(screen.getByTestId('alcohol-trend')).toHaveTextContent(
            'Drinks per week: 3 fewer than the previous 30 days'
        );
        expect(screen.getAllByTestId('alcohol-calendar-cell')).toHaveLength(30);
        expect(metric('drinking-days')).toHaveTextContent('1 / 30');
    });

    it('tints the calendar by drinks, with a ring for 5 or more', () => {
        render(
            <AlcoholStats
                habit={alcoholHabit([drink(1, 1), drink(2, 3), drink(3, 7)])}
                today={today}
                timezone="UTC"
            />
        );
        const tones = screen
            .getAllByTestId('alcohol-calendar-cell')
            .slice(-4)
            .map((cell) => cell.getAttribute('data-tone'));
        expect(tones).toEqual([
            'bg-danger ring-2 ring-inset ring-surface-on',
            'bg-danger',
            'bg-danger-container',
            'bg-success-container',
        ]);
    });

    it('shows no bands and dashes before any drink is noted', () => {
        render(
            <AlcoholStats
                habit={alcoholHabit([])}
                today={today}
                timezone="UTC"
            />
        );
        expect(screen.queryByTestId('alcohol-intensity-breakdown')).toBeNull();
        expect(metric('average')).toHaveTextContent('–');
        expect(metric('peak')).toHaveTextContent('–');
    });
});
