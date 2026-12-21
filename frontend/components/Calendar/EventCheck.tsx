import React from 'react';
import { useTranslation } from 'react-i18next';

interface EventCheckProps {
    title: string;
    color?: string | null;
    onCheck: () => void;
    className?: string;
}

// The round check of a calendar event, in its calendar's colour: checked, the
// event leaves Cadence.
const EventCheck: React.FC<EventCheckProps> = ({
    title,
    color,
    onCheck,
    className = '',
}) => {
    const { t } = useTranslation();
    return (
        <button
            type="button"
            role="checkbox"
            aria-checked={false}
            aria-label={t('calendar.hidden.check', 'Done, hide: {{title}}', {
                title,
            })}
            data-testid="event-check"
            onClick={onCheck}
            className={`-m-1.5 shrink-0 rounded-full p-1.5 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-primary ${className}`}
        >
            <span
                className="block h-[14px] w-[14px] rounded-full border-2 border-primary hover:bg-primary/10"
                style={{ borderColor: color || undefined }}
            />
        </button>
    );
};

export default EventCheck;
