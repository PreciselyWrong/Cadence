process.env.CADENCE_SESSION_SECRET =
    process.env.CADENCE_SESSION_SECRET || 'task-done-test-session-secret';

const request = require('supertest');
const app = require('../../app');
const { Notification, Task, sequelize } = require('../../models');
const stream = require('../../utils/notificationStream');
const { createTestUser } = require('../helpers/testUtils');

describe('a completed task closes its reminders', () => {
    let user, task, otherTask, reminder, otherReminder, read, unsubscribe;

    const unreadUids = async () =>
        (
            await Notification.findAll({
                where: { user_id: user.id, read_at: null },
            })
        ).map((n) => n.uid);

    beforeEach(async () => {
        const stamp = `${Date.now()}_${Math.random()}`;
        user = await createTestUser({ email: `done_${stamp}@example.com` });
        task = await Task.create({ name: 'Pay the bill', user_id: user.id });
        otherTask = await Task.create({ name: 'Walk', user_id: user.id });
        const base = {
            user_id: user.id,
            title: 'Reminder',
            sources: ['desktop'],
        };
        reminder = await Notification.create({
            ...base,
            type: 'reminder',
            data: { taskUid: task.uid, reason: 'task_reminder' },
            sent_at: new Date(),
        });
        otherReminder = await Notification.create({
            ...base,
            type: 'reminder',
            data: { taskUid: otherTask.uid, reason: 'timed_task' },
            sent_at: new Date(),
        });
        read = [];
        unsubscribe = stream.subscribe(
            user.id,
            () => {},
            (event) => read.push(...event.uids)
        );
    });

    afterEach(() => unsubscribe());

    it('marks its unread reminders read and publishes notification_read', async () => {
        await task.update({ status: Task.STATUS.DONE });

        expect(await unreadUids()).not.toContain(reminder.uid);
        expect(read).toEqual([reminder.uid]);
    });

    it('leaves the reminders of other tasks unread', async () => {
        await task.update({ status: Task.STATUS.DONE });

        expect(await unreadUids()).toContain(otherReminder.uid);
    });

    it('leaves a plugin message that names the task unread', async () => {
        const plugin = await Notification.create({
            user_id: user.id,
            type: 'system',
            title: 'Plugin',
            data: { pluginId: 'hermes', taskUid: task.uid },
            sources: ['desktop'],
            sent_at: new Date(),
        });

        await task.update({ status: Task.STATUS.DONE });

        expect(await unreadUids()).toContain(plugin.uid);
    });

    it('does nothing when the rollback undoes the completion', async () => {
        await expect(
            sequelize.transaction(async (transaction) => {
                await task.update(
                    { status: Task.STATUS.DONE },
                    { transaction }
                );
                throw new Error('rollback');
            })
        ).rejects.toThrow('rollback');

        expect(await unreadUids()).toContain(reminder.uid);
        expect(read).toEqual([]);
    });

    it('does nothing for a task that was already done', async () => {
        await task.update({ status: Task.STATUS.DONE });
        read.length = 0;
        await reminder.reload();
        await reminder.update({ read_at: null });

        await task.update({ name: 'Pay the bill today' });

        expect(read).toEqual([]);
    });

    it('closes the reminder of a recurring task completed through the API', async () => {
        const daily = await Task.create({
            name: 'Water the plants',
            user_id: user.id,
            recurrence_type: 'daily',
            recurrence_interval: 1,
            due_date: new Date(),
        });
        const dailyReminder = await Notification.create({
            user_id: user.id,
            title: 'Reminder',
            sources: ['desktop'],
            type: 'reminder',
            data: { taskUid: daily.uid, reason: 'task_reminder' },
            sent_at: new Date(),
        });
        const agent = request.agent(app);
        await agent
            .post('/api/login')
            .send({ email: user.email, password: 'password123' });

        const res = await agent
            .patch(`/api/task/${daily.uid}`)
            .send({ status: Task.STATUS.DONE });

        expect(res.status).toBe(200);
        expect(await unreadUids()).not.toContain(dailyReminder.uid);
        expect(read).toContain(dailyReminder.uid);
    });
});
