'use strict';

const { safeAddColumns } = require('../utils/migration-utils');

// How a newsletter can be left, read from the mail's own headers
// (docs/43-mail-triage.md, « Unsubscribe »).
module.exports = {
    async up(queryInterface, Sequelize) {
        await safeAddColumns(queryInterface, 'mail_items', [
            {
                name: 'unsubscribe',
                definition: { type: Sequelize.JSON, allowNull: true },
            },
        ]);
    },

    async down(queryInterface) {
        await queryInterface.removeColumn('mail_items', 'unsubscribe');
    },
};
