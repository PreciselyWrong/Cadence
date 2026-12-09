// Alcohol statistics weighed by the number of drinks, the web twin of the
// Android domain (android/domain/.../AlcoholStats.kt: AlcoholStatsCalculator
// days, alcoholDayIntensity, AlcoholStats.window). Keep both in step.
import { addDays } from './cadenceHabitUtils';

export type AlcoholDayStatus =
    | 'CLEAR'
    | 'DRINKING'
    | 'PAUSED'
    | 'UNOBSERVED'
    | 'TODAY_CLEAR'
    | 'TODAY_DRINKING';

export interface AlcoholDay {
    date: string;
    status: AlcoholDayStatus;
    standardDrinks: number | null;
}

export type AlcoholDayIntensity = 'LIGHT' | 'MODERATE' | 'HEAVY' | 'UNKNOWN';

export interface AlcoholWindowStats {
    observedDays: number;
    drinkingDays: number;
    knownQuantityDays: number;
    /** Sum of the known amounts; amounts still to specify do not count. */
    totalDrinks: number;
    /** Null under 7 tracked days: a weekly mean over less than a week misleads. */
    drinksPerWeek: number | null;
    averagePerDrinkingDay: number | null;
    peakDrinks: number | null;
    lightDays: number;
    moderateDays: number;
    heavyDays: number;
    unknownDays: number;
    previousDrinksPerWeek: number | null;
}

interface PauseLike {
    start: string;
    end_exclusive: string | null;
}

interface ConsumptionLike {
    local_date: string;
    standard_drinks: number | null;
}

const pausedOn = (date: string, pauses: PauseLike[]) =>
    pauses.some(
        (p) => date >= p.start && (!p.end_exclusive || date < p.end_exclusive)
    );

/** 1-2 drinks: LIGHT; 3-4: MODERATE; 5 or more: HEAVY; amount unknown: UNKNOWN. */
export function alcoholDayIntensity(
    standardDrinks: number | null
): AlcoholDayIntensity {
    if (standardDrinks == null) return 'UNKNOWN';
    if (standardDrinks <= 2) return 'LIGHT';
    if (standardDrinks <= 4) return 'MODERATE';
    return 'HEAVY';
}

/**
 * One day per date, from a year ago (or the start, if earlier) to today: the
 * tracked days before the start are UNOBSERVED, paused days PAUSED.
 */
export function alcoholDays(input: {
    startsOn: string;
    today: string;
    consumptions: ConsumptionLike[];
    pauses: PauseLike[];
}): AlcoholDay[] {
    const { startsOn, today } = input;
    const byDay = new Map<string, ConsumptionLike>();
    for (const c of input.consumptions) {
        if (c.local_date < startsOn || c.local_date > today) continue;
        if (!byDay.has(c.local_date)) byDay.set(c.local_date, c);
    }
    const pauses = input.pauses.filter(
        (p) => !p.end_exclusive || p.end_exclusive > startsOn
    );
    const yearAgo = addDays(today, -364);
    const days: AlcoholDay[] = [];
    for (
        let date = startsOn < yearAgo ? startsOn : yearAgo;
        date <= today;
        date = addDays(date, 1)
    ) {
        const consumption = byDay.get(date);
        let status: AlcoholDayStatus;
        if (date < startsOn) status = 'UNOBSERVED';
        else if (pausedOn(date, pauses)) status = 'PAUSED';
        else if (date === today)
            status = consumption ? 'TODAY_DRINKING' : 'TODAY_CLEAR';
        else status = consumption ? 'DRINKING' : 'CLEAR';
        days.push({
            date,
            status,
            standardDrinks: consumption?.standard_drinks ?? null,
        });
    }
    return days;
}

const isObserved = (day: AlcoholDay) =>
    day.status !== 'PAUSED' && day.status !== 'UNOBSERVED';

const isDrinking = (day: AlcoholDay) =>
    day.status === 'DRINKING' || day.status === 'TODAY_DRINKING';

function summarize(
    days: AlcoholDay[],
    previousDrinksPerWeek: number | null = null
): AlcoholWindowStats {
    const observed = days.filter(isObserved).length;
    const drinking = days.filter(isDrinking);
    const known = drinking
        .map((d) => d.standardDrinks)
        .filter((n): n is number => n != null);
    const totalDrinks = known.reduce((sum, n) => sum + n, 0);
    const intensities = drinking.map((d) =>
        alcoholDayIntensity(d.standardDrinks)
    );
    const count = (level: AlcoholDayIntensity) =>
        intensities.filter((i) => i === level).length;
    return {
        observedDays: observed,
        drinkingDays: drinking.length,
        knownQuantityDays: known.length,
        totalDrinks,
        drinksPerWeek: observed < 7 ? null : (totalDrinks * 7) / observed,
        averagePerDrinkingDay: known.length ? totalDrinks / known.length : null,
        peakDrinks: known.length ? Math.max(...known) : null,
        lightDays: count('LIGHT'),
        moderateDays: count('MODERATE'),
        heavyDays: count('HEAVY'),
        unknownDays: count('UNKNOWN'),
        previousDrinksPerWeek,
    };
}

/** The last lengthDays days (null: all the history), against the same length just before. */
export function alcoholWindow(
    days: AlcoholDay[],
    lengthDays: number | null
): AlcoholWindowStats {
    if (lengthDays !== null && lengthDays <= 0) {
        throw new Error('Window length must be positive');
    }
    if (lengthDays === null) return summarize(days);
    const previous =
        days.length >= 2 * lengthDays
            ? summarize(
                  days.slice(
                      days.length - 2 * lengthDays,
                      days.length - lengthDays
                  )
              ).drinksPerWeek
            : null;
    return summarize(days.slice(-lengthDays), previous);
}

/** The civil date of an instant on the clock of a zone. */
export function dateInZone(instant: string, zone: string): string {
    const at = new Date(instant);
    try {
        return new Intl.DateTimeFormat('en-CA', {
            timeZone: zone,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        }).format(at);
    } catch {
        return at.toISOString().slice(0, 10);
    }
}
