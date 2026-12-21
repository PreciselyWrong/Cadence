'use strict';

// Events checked off on the web: one occurrence disappears from Cadence, the
// calendar is never written. The key is what the event says (title, start,
// end), not its id: the same event carried by two calendars goes away once,
// and an event that moves to another time comes back.
const crypto = require('crypto');
const { Op } = require('sequelize');
const { HiddenCalendarEvent } = require('../../models');
const { ValidationError, NotFoundError } = require('../../shared/errors');

const RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
const TITLE_MAX = 255;
const WHEN = /^\d{4}-\d{2}-\d{2}(T[\d:.]+Z)?$/;

const keyOf = ({ title, start, end, all_day: allDay }) =>
    crypto
        .createHash('sha256')
        .update(
            JSON.stringify([
                (title || '').trim().toLowerCase(),
                start,
                end,
                !!allDay,
            ])
        )
        .digest('hex');

const serialize = (row) => ({
    uid: row.uid,
    title: row.title,
    start: row.start,
    end: row.end,
    all_day: row.all_day,
});

const isWhen = (value) =>
    typeof value === 'string' &&
    WHEN.test(value) &&
    !Number.isNaN(Date.parse(value));

async function hide(userId, body = {}) {
    const { title, start, end, all_day: allDay } = body;
    if (typeof title !== 'string') {
        throw new ValidationError('title is required');
    }
    if (!isWhen(start) || !isWhen(end)) {
        throw new ValidationError('start and end must be ISO 8601 dates');
    }
    if (typeof allDay !== 'boolean') {
        throw new ValidationError('all_day must be a boolean');
    }
    await HiddenCalendarEvent.destroy({
        where: {
            user_id: userId,
            end: {
                [Op.lt]: new Date(Date.now() - RETENTION_MS).toISOString(),
            },
        },
    });
    const [row] = await HiddenCalendarEvent.findOrCreate({
        where: { user_id: userId, event_key: keyOf(body) },
        defaults: {
            title: title.trim().slice(0, TITLE_MAX),
            start,
            end,
            all_day: allDay,
        },
    });
    return serialize(row);
}

async function list(userId) {
    const rows = await HiddenCalendarEvent.findAll({
        where: { user_id: userId },
        order: [['start', 'DESC']],
    });
    return rows.map(serialize);
}

async function restore(userId, uid) {
    const removed = await HiddenCalendarEvent.destroy({
        where: { user_id: userId, uid },
    });
    if (!removed) throw new NotFoundError('Hidden event not found');
}

async function withoutHidden(userId, events) {
    if (events.length === 0) return events;
    const rows = await HiddenCalendarEvent.findAll({
        where: { user_id: userId },
        attributes: ['event_key'],
    });
    if (rows.length === 0) return events;
    const hidden = new Set(rows.map((row) => row.event_key));
    return events.filter((event) => !hidden.has(keyOf(event)));
}

module.exports = { hide, list, restore, withoutHidden };
