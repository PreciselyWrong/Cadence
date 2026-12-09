import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Segmented from '../Shared/ui/Segmented';
import { CadenceHabitDetail } from '../../utils/cadenceHabitsService';
import { formatDate } from '../../utils/cadenceHabitUtils';
import {
    AlcoholDay,
    AlcoholDayIntensity,
    AlcoholWindowStats,
    alcoholDayIntensity,
    alcoholDays,
    alcoholWindow,
    dateInZone,
} from '../../utils/alcoholStats';

interface AlcoholStatsProps {
    habit: CadenceHabitDetail;
    today: string;
    timezone: string;
}

type PeriodId = '30' | '90' | '365' | 'all';

const PERIOD_DAYS: Record<PeriodId, number | null> = {
    '30': 30,
    '90': 90,
    '365': 365,
    all: null,
};

// Shared by the calendar and the bands: pink, red, red with a ring (the tint
// alone does not tell the strongest level apart).
const INTENSITY_TONE: Record<AlcoholDayIntensity, string> = {
    LIGHT: 'bg-danger-container',
    MODERATE: 'bg-danger',
    UNKNOWN: 'bg-danger',
    HEAVY: 'bg-danger ring-2 ring-inset ring-surface-on',
};

const dayTone = (day: AlcoholDay) => {
    switch (day.status) {
        case 'DRINKING':
        case 'TODAY_DRINKING':
            return INTENSITY_TONE[alcoholDayIntensity(day.standardDrinks)];
        case 'CLEAR':
            return 'bg-success';
        case 'TODAY_CLEAR':
            return 'bg-success-container';
        default:
            return 'bg-surface-variant';
    }
};

// Monday-first index of a civil date, for the weekly grid.
const mondayIndex = (date: string) =>
    (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;

// Alcohol statistics for a chosen period, each day weighed by its number of
// drinks (parity with the Android statistics sheet).
const AlcoholStats: React.FC<AlcoholStatsProps> = ({
    habit,
    today,
    timezone,
}) => {
    const { t, i18n } = useTranslation();
    const language = i18n?.language ?? 'en';
    const [period, setPeriod] = useState<PeriodId>('90');
    const calendarRef = useRef<HTMLDivElement>(null);

    const startsOn = habit.abstinence_started_at
        ? dateInZone(habit.abstinence_started_at, timezone)
        : habit.starts_on;
    const days = useMemo(
        () =>
            alcoholDays({
                startsOn,
                today,
                consumptions: habit.alcohol_consumptions,
                pauses: habit.pauses,
            }),
        [startsOn, today, habit.alcohol_consumptions, habit.pauses]
    );
    const length = PERIOD_DAYS[period];
    const window = useMemo(() => alcoholWindow(days, length), [days, length]);
    const shown = length === null ? days : days.slice(-length);

    // Today sits at the right end: start there, older weeks scroll into view.
    useEffect(() => {
        const el = calendarRef.current;
        if (el) el.scrollLeft = el.scrollWidth;
    }, [period, days]);

    const number = (value: number) =>
        new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(
            value
        );
    const orDash = (value: number | null) =>
        value === null ? '–' : number(value);

    const metrics: [string, string, string][] = [
        [
            'drinking-days',
            t('cadenceHabits.alcohol.stats.drinkingDays', 'Days with alcohol'),
            `${window.drinkingDays} / ${window.observedDays}`,
        ],
        [
            'per-week',
            t('cadenceHabits.alcohol.stats.perWeek', 'Drinks per week'),
            orDash(window.drinksPerWeek),
        ],
        [
            'total',
            t('cadenceHabits.alcohol.stats.totalDrinks', 'Drinks noted'),
            number(window.totalDrinks),
        ],
        [
            'average',
            t(
                'cadenceHabits.alcohol.stats.average',
                'Average per drinking day'
            ),
            orDash(window.averagePerDrinkingDay),
        ],
        [
            'peak',
            t('cadenceHabits.alcohol.stats.peak', 'Maximum in a day'),
            orDash(window.peakDrinks),
        ],
    ];

    const dayLabel = (day: AlcoholDay) => {
        switch (day.status) {
            case 'DRINKING':
            case 'TODAY_DRINKING':
                return day.standardDrinks
                    ? t('cadenceHabits.alcohol.count', '{{count}} drinks', {
                          count: day.standardDrinks,
                      })
                    : t('cadenceHabits.alcohol.toSpecify', 'to specify');
            case 'CLEAR':
            case 'TODAY_CLEAR':
                return t(
                    'cadenceHabits.alcohol.stats.dayClear',
                    'No drink noted'
                );
            case 'PAUSED':
                return t('cadenceHabits.calendar.paused', 'paused');
            default:
                return t(
                    'cadenceHabits.alcohol.stats.dayUnobserved',
                    'Not tracked'
                );
        }
    };

    const firstOffset = shown.length ? mondayIndex(shown[0].date) : 0;

    return (
        <section
            aria-labelledby="alcohol-stats-title"
            className="rounded-card bg-surface-card p-4"
            data-testid="alcohol-stats"
        >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h2
                    id="alcohol-stats-title"
                    className="text-title-m text-surface-on"
                >
                    {t(
                        'cadenceHabits.alcohol.stats.title',
                        'Alcohol statistics'
                    )}
                </h2>
                <Segmented
                    aria-label={t(
                        'cadenceHabits.alcohol.stats.period',
                        'Period'
                    )}
                    selected={period}
                    onSelect={(id) => setPeriod(id as PeriodId)}
                    options={[
                        {
                            id: '30',
                            label: t(
                                'cadenceHabits.alcohol.stats.days30',
                                '30 days'
                            ),
                        },
                        {
                            id: '90',
                            label: t(
                                'cadenceHabits.alcohol.stats.days90',
                                '90 days'
                            ),
                        },
                        {
                            id: '365',
                            label: t(
                                'cadenceHabits.alcohol.stats.year',
                                '1 year'
                            ),
                        },
                        {
                            id: 'all',
                            label: t('cadenceHabits.alcohol.stats.all', 'All'),
                        },
                    ]}
                />
            </div>

            <dl className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
                {metrics.map(([id, label, value]) => (
                    <div key={id} data-testid={`alcohol-metric-${id}`}>
                        <dt className="text-label-m text-surface-on-variant">
                            {label}
                        </dt>
                        <dd
                            className={`text-title ${
                                id === 'drinking-days' &&
                                window.drinkingDays > 0
                                    ? 'text-danger'
                                    : 'text-surface-on'
                            }`}
                        >
                            {value}
                        </dd>
                    </div>
                ))}
            </dl>

            <Trend window={window} days={length} number={number} />

            {window.drinkingDays > 0 && <Bands window={window} />}

            <h3 className="mb-2 mt-4 text-label text-surface-on">
                {t(
                    'cadenceHabits.alcohol.stats.calendarTitle',
                    'Drinking calendar'
                )}
            </h3>
            <div ref={calendarRef} className="overflow-x-auto pb-1">
                <div
                    className="grid w-max grid-flow-col gap-1"
                    style={{ gridTemplateRows: 'repeat(7, 0.75rem)' }}
                >
                    {shown.map((day, index) => {
                        const slot = firstOffset + index;
                        return (
                            <div
                                key={day.date}
                                data-testid="alcohol-calendar-cell"
                                data-tone={dayTone(day)}
                                title={t(
                                    'cadenceHabits.patterns.cellStatus',
                                    '{{date}}: {{status}}',
                                    {
                                        date: formatDate(day.date, language),
                                        status: dayLabel(day),
                                    }
                                )}
                                className={`h-3 w-3 rounded-sm ${dayTone(day)}`}
                                style={{
                                    gridColumn: Math.floor(slot / 7) + 1,
                                    gridRow: (slot % 7) + 1,
                                }}
                            />
                        );
                    })}
                </div>
            </div>
            <p className="mt-2 text-label-m text-surface-on-variant">
                {t(
                    'cadenceHabits.alcohol.stats.calendarHelp',
                    'Pink: 1 or 2 drinks. Red: 3 or 4, or an amount to specify. Red with a ring: 5 or more.'
                )}
            </p>
        </section>
    );
};

const Trend: React.FC<{
    window: AlcoholWindowStats;
    days: number | null;
    number: (value: number) => string;
}> = ({ window, days, number }) => {
    const { t } = useTranslation();
    const current = window.drinksPerWeek;
    const previous = window.previousDrinksPerWeek;
    if (current === null || previous === null || days === null) return null;
    const delta = current - previous;
    let text: string;
    let tone: string;
    if (Math.abs(delta) < 0.5) {
        text = t(
            'cadenceHabits.alcohol.stats.trendStable',
            'Drinks per week: same as the previous {{days}} days',
            { days }
        );
        tone = 'text-surface-on-variant';
    } else if (delta < 0) {
        text = t(
            'cadenceHabits.alcohol.stats.trendDown',
            'Drinks per week: {{delta}} fewer than the previous {{days}} days',
            { delta: number(-delta), days }
        );
        tone = 'text-success';
    } else {
        text = t(
            'cadenceHabits.alcohol.stats.trendUp',
            'Drinks per week: {{delta}} more than the previous {{days}} days',
            { delta: number(delta), days }
        );
        tone = 'text-danger';
    }
    return (
        <p data-testid="alcohol-trend" className={`text-body-m ${tone}`}>
            {text}
        </p>
    );
};

const Bands: React.FC<{ window: AlcoholWindowStats }> = ({ window }) => {
    const { t } = useTranslation();
    const rows: [AlcoholDayIntensity, string, number][] = (
        [
            [
                'LIGHT',
                t('cadenceHabits.alcohol.stats.bandLight', '1 or 2 drinks'),
                window.lightDays,
            ],
            [
                'MODERATE',
                t('cadenceHabits.alcohol.stats.bandModerate', '3 or 4 drinks'),
                window.moderateDays,
            ],
            [
                'HEAVY',
                t('cadenceHabits.alcohol.stats.bandHeavy', '5 drinks or more'),
                window.heavyDays,
            ],
            [
                'UNKNOWN',
                t(
                    'cadenceHabits.alcohol.stats.bandUnknown',
                    'Amount to specify'
                ),
                window.unknownDays,
            ],
        ] as [AlcoholDayIntensity, string, number][]
    ).filter(([, , count]) => count > 0);
    return (
        <div
            data-testid="alcohol-intensity-breakdown"
            className="mt-3 space-y-2 rounded-control bg-surface-variant/40 px-4 py-3"
        >
            <h3 className="text-label text-surface-on">
                {t(
                    'cadenceHabits.alcohol.stats.bandsTitle',
                    'Days by number of drinks'
                )}
            </h3>
            {rows.map(([level, label, count]) => (
                <div key={level}>
                    <div className="flex items-center gap-3 text-body-m">
                        <span
                            aria-hidden="true"
                            className={`h-3 w-3 shrink-0 rounded-sm ${INTENSITY_TONE[level]}`}
                        />
                        <span className="flex-1 text-surface-on">{label}</span>
                        <span className="text-surface-on-variant">
                            {t(
                                'cadenceHabits.abstinence.days',
                                '{{count}} days',
                                {
                                    count,
                                }
                            )}
                        </span>
                    </div>
                    <div className="mt-1 h-1 rounded-full bg-surface-variant">
                        <div
                            className="h-1 rounded-full bg-surface-on-variant"
                            style={{
                                width: `${Math.min(100, (count / window.drinkingDays) * 100)}%`,
                            }}
                        />
                    </div>
                </div>
            ))}
        </div>
    );
};

export default AlcoholStats;
