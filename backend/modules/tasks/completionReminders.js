'use strict';

const notificationStream = require('../../utils/notificationStream');

// A reminder is about work still to do: once the task is done, or the due
// occurrence of a recurring task is completed or skipped, on any client, its
// unread reminders are read, so the phone and the desktop tray drop them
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

async function closeReminders(Notification, { userId, taskUid }, options) {
    const transaction = options.transaction;
    // Filtered here rather than with a JSON path in SQL: one code path for
    // SQLite and Postgres, over a user's few unread reminders.
    const unread = await Notification.findAll({
        where: {
            user_id: userId,
            type: REMINDER_TYPES,
            read_at: null,
            dismissed_at: null,
        },
        transaction,
    });
    const reminders = unread.filter((n) => n.data?.taskUid === taskUid);
    if (reminders.length === 0) return;
    await Notification.update(
        { read_at: new Date() },
        { where: { id: reminders.map((n) => n.id) }, transaction }
    );
    const announce = () =>
        notificationStream.publishRead(userId, reminders, { byUser: false });
    if (transaction) transaction.afterCommit(announce);
    else announce();
}

function install({ Task, Notification, RecurringCompletion }) {
    Task.addHook('afterUpdate', (task, options) =>
        isCompletion(task)
            ? closeReminders(
                  Notification,
                  { userId: task.user_id, taskUid: task.uid },
                  options
              )
            : undefined
    );
    RecurringCompletion.addHook('afterCreate', async (completion, options) => {
        const task = await Task.findByPk(completion.task_id, {
            attributes: ['uid', 'user_id'],
            transaction: options.transaction,
        });
        if (!task) return;
        await closeReminders(
            Notification,
            { userId: task.user_id, taskUid: task.uid },
            options
        );
    });
}

module.exports = { install };
