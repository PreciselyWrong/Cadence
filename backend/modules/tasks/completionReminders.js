'use strict';

const { Op } = require('sequelize');
const notificationStream = require('../../utils/notificationStream');

// A reminder is about work still to do: once the task is done, on any client,
// its unread reminders are read, so the phone and the desktop tray drop them
// (`notification_read`). Read in the completion's transaction, announced once
// it commits: a rolled-back completion leaves the reminders alone.
const REMINDER_TYPES = ['reminder', 'task_due_soon'];

const isCompletion = (task) => {
    const { DONE } = task.constructor.STATUS;
    return (
        task.changed('status') &&
        task.status === DONE &&
        task.previous('status') !== DONE
    );
};

async function closeReminders(Notification, task, options) {
    if (!isCompletion(task)) return;
    const transaction = options.transaction;
    const reminders = await Notification.findAll({
        where: {
            user_id: task.user_id,
            type: { [Op.in]: REMINDER_TYPES },
            read_at: null,
            dismissed_at: null,
            'data.taskUid': task.uid,
        },
        transaction,
    });
    if (reminders.length === 0) return;
    await Notification.update(
        { read_at: new Date() },
        { where: { id: reminders.map((n) => n.id) }, transaction }
    );
    const announce = () =>
        notificationStream.publishRead(task.user_id, reminders, {
            byUser: false,
        });
    if (transaction) transaction.afterCommit(announce);
    else announce();
}

function install(models) {
    models.Task.addHook('afterUpdate', (task, options) =>
        closeReminders(models.Notification, task, options)
    );
}

module.exports = { install };
