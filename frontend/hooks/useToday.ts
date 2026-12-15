import { useEffect, useState } from 'react';
import { todayInUserTimezone } from '../utils/dateUtils';
import { watchDayChange } from '../utils/liveUpdates';

// Today's date (YYYY-MM-DD, user's timezone), moving on at midnight while the
// window stays open.
export const useToday = (): string => {
    const [today, setToday] = useState(todayInUserTimezone);
    useEffect(() => watchDayChange(setToday), []);
    return today;
};
