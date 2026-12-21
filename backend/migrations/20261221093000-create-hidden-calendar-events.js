'use strict';

const {
    safeCreateTable,
    safeEnsureIndex,
} = require('../utils/migration-utils');

// Calendar events checked off in Cadence: hidden here, untouched in their
// calendar (modules/calendar-feeds/hiddenEvents.js).
module.exports = {
    async up(queryInterface, Sequelize) {
        await safeCreateTable(queryInterface, 'hidden_calendar_events', {
            id: {
                type: Sequelize.INTEGER,
                primaryKey: true,
                autoIncrement: true,
            },
            uid: { type: Sequelize.STRING, allowNull: false, unique: true },
            user_id: {
                type: Sequelize.INTEGER,
                allowNull: false,
                references: { model: 'users', key: 'id' },
                onDelete: 'CASCADE',
            },
            event_key: { type: Sequelize.STRING(64), allowNull: false },
            title: { type: Sequelize.STRING(255), allowNull: false },
            start: { type: Sequelize.STRING(32), allowNull: false },
            end: { type: Sequelize.STRING(32), allowNull: false },
            all_day: { type: Sequelize.BOOLEAN, allowNull: false },
            created_at: { type: Sequelize.DATE, allowNull: false },
            updated_at: { type: Sequelize.DATE, allowNull: false },
        });
        await safeEnsureIndex(
            queryInterface,
            'hidden_calendar_events',
            ['user_id', 'event_key'],
            { unique: true, name: 'hidden_calendar_events_user_key_unique' }
        );
    },

    async down(queryInterface) {
        await queryInterface.dropTable('hidden_calendar_events');
    },
};
