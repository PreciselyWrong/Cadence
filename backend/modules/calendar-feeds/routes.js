'use strict';

const express = require('express');
const router = express.Router();
const calendarFeedsController = require('./controller');

router.get('/calendar-feeds', calendarFeedsController.list);
router.get('/calendar-feeds/events', calendarFeedsController.events);
router.get(
    '/calendar-feeds/hidden-events',
    calendarFeedsController.hiddenEvents
);
router.post('/calendar-feeds/hidden-events', calendarFeedsController.hideEvent);
router.delete(
    '/calendar-feeds/hidden-events/:uid',
    calendarFeedsController.restoreEvent
);
router.post('/calendar-feeds', calendarFeedsController.create);
router.patch('/calendar-feeds/:uid', calendarFeedsController.update);
router.delete('/calendar-feeds/:uid', calendarFeedsController.remove);

module.exports = router;
