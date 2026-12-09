import {
    alcoholDayIntensity,
    alcoholDays,
    alcoholWindow,
    dateInZone,
} from '../alcoholStats';
import { addDays } from '../cadenceHabitUtils';

// Same cases as android/domain/.../AlcoholStatsTest.kt.
const today = '2026-09-11';
const back = (n: number) => addDays(today, -n);
const consumption = (n: number, drinks: number | null = null) => ({
    local_date: back(n),
    standard_drinks: drinks,
});
const days = (
    consumptions: ReturnType<typeof consumption>[],
    pauses: { start: string; end_exclusive: string | null }[] = [],
    startsOn = back(120)
) => alcoholDays({ startsOn, today, consumptions, pauses });

describe('alcoholDayIntensity', () => {
    it('bands days by drinks', () => {
        expect(alcoholDayIntensity(null)).toBe('UNKNOWN');
        expect(alcoholDayIntensity(1)).toBe('LIGHT');
        expect(alcoholDayIntensity(2)).toBe('LIGHT');
        expect(alcoholDayIntensity(3)).toBe('MODERATE');
        expect(alcoholDayIntensity(4)).toBe('MODERATE');
        expect(alcoholDayIntensity(5)).toBe('HEAVY');
        expect(alcoholDayIntensity(12)).toBe('HEAVY');
    });
});

describe('alcoholDays', () => {
    it('covers at least a year and distinguishes today', () => {
        const result = days([consumption(1, 2), consumption(0)], [], back(2));
        expect(result.length).toBe(365);
        expect(result[0].status).toBe('UNOBSERVED');
        expect(result[result.length - 2]).toEqual({
            date: back(1),
            status: 'DRINKING',
            standardDrinks: 2,
        });
        expect(result[result.length - 1].status).toBe('TODAY_DRINKING');
        expect(result[result.length - 1].standardDrinks).toBeNull();
        expect(alcoholWindow(result, 30).observedDays).toBe(3);
    });

    it('starts at the start date when it is older than a year', () => {
        const result = days([], [], back(500));
        expect(result.length).toBe(501);
        expect(result[0].date).toBe(back(500));
    });

    it('marks paused days and ignores drinks before the start', () => {
        const result = days(
            [consumption(130, 3), consumption(5, 1)],
            [{ start: back(5), end_exclusive: back(4) }]
        );
        expect(result.find((d) => d.date === back(5))?.status).toBe('PAUSED');
        expect(result.find((d) => d.date === back(130))?.status).toBe(
            'UNOBSERVED'
        );
    });
});

describe('alcoholWindow', () => {
    it('weighs the period by drinks and excludes unknown amounts', () => {
        const result = alcoholWindow(
            days([
                consumption(0, 2),
                consumption(5),
                consumption(20, 4),
                consumption(40, 3),
                consumption(100, 9),
            ]),
            30
        );
        expect(result.drinkingDays).toBe(3);
        expect(result.observedDays).toBe(30);
        expect(result.totalDrinks).toBe(6);
        expect(result.knownQuantityDays).toBe(2);
        expect(result.averagePerDrinkingDay).toBe(3);
        expect(result.peakDrinks).toBe(4);
        expect(result.drinksPerWeek).toBeCloseTo(1.4);
        expect(result.lightDays).toBe(1);
        expect(result.moderateDays).toBe(1);
        expect(result.heavyDays).toBe(0);
        expect(result.unknownDays).toBe(1);
    });

    it('compares with the same length just before', () => {
        const result = alcoholWindow(
            days([consumption(3, 2), consumption(6, 6), consumption(40, 14)]),
            30
        );
        expect(result.drinksPerWeek).toBeCloseTo((8 * 7) / 30);
        expect(result.previousDrinksPerWeek).toBeCloseTo((14 * 7) / 30);
        expect(result.lightDays).toBe(1);
        expect(result.heavyDays).toBe(1);
    });

    it('has no weekly mean under 7 tracked days, nor a comparison without history', () => {
        const fresh = days([consumption(1, 3)], [], back(3));
        const result = alcoholWindow(fresh, 30);
        expect(result.observedDays).toBe(4);
        expect(result.drinksPerWeek).toBeNull();
        expect(result.previousDrinksPerWeek).toBeNull();
        expect(result.peakDrinks).toBe(3);
        // A year needs two years of days to compare.
        expect(alcoholWindow(days([]), 365).previousDrinksPerWeek).toBeNull();
    });

    it('leaves paused days out of the tracked days', () => {
        const result = alcoholWindow(
            days(
                [consumption(10, 1), consumption(2, 1), consumption(1, 1)],
                [{ start: back(8), end_exclusive: back(6) }]
            ),
            30
        );
        expect(result.drinkingDays).toBe(3);
        expect(result.observedDays).toBe(28);
    });

    it('takes the whole history for all time and refuses an empty window', () => {
        const all = alcoholWindow(days([consumption(100, 9)]), null);
        expect(all.totalDrinks).toBe(9);
        expect(all.observedDays).toBe(121);
        expect(all.previousDrinksPerWeek).toBeNull();
        expect(() => alcoholWindow(days([]), 0)).toThrow();
    });
});

describe('dateInZone', () => {
    it('reads the civil date on the clock of the zone', () => {
        expect(dateInZone('2026-03-28T23:30:00Z', 'Europe/Zurich')).toBe(
            '2026-03-29'
        );
        expect(dateInZone('2026-03-28T23:30:00Z', 'UTC')).toBe('2026-03-28');
    });
});
