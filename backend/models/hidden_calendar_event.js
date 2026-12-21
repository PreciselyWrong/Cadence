const { DataTypes } = require('sequelize');
const { uid } = require('../utils/uid');

// One occurrence of a calendar event the user checked off in Cadence. The
// calendar itself is never written (modules/calendar-feeds/hiddenEvents.js).
module.exports = (sequelize) => {
    const HiddenCalendarEvent = sequelize.define(
        'HiddenCalendarEvent',
        {
            id: {
                type: DataTypes.INTEGER,
                primaryKey: true,
                autoIncrement: true,
            },
            uid: {
                type: DataTypes.STRING,
                allowNull: false,
                unique: true,
                defaultValue: uid,
            },
            user_id: {
                type: DataTypes.INTEGER,
                allowNull: false,
                references: { model: 'users', key: 'id' },
                onDelete: 'CASCADE',
            },
            event_key: { type: DataTypes.STRING(64), allowNull: false },
            title: { type: DataTypes.STRING(255), allowNull: false },
            // A day (all-day event) or an ISO time, as the feeds give them.
            start: { type: DataTypes.STRING(32), allowNull: false },
            end: { type: DataTypes.STRING(32), allowNull: false },
            all_day: { type: DataTypes.BOOLEAN, allowNull: false },
        },
        {
            tableName: 'hidden_calendar_events',
            indexes: [
                {
                    name: 'hidden_calendar_events_user_key_unique',
                    unique: true,
                    fields: ['user_id', 'event_key'],
                },
            ],
        }
    );
    return HiddenCalendarEvent;
};
