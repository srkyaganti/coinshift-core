const moment = require('moment');

module.exports = () => {
  const addSecondsToCurrentTime = (seconds, date) => moment(date).add(seconds, 'seconds');

  const currentMomentDateTime = () => moment();

  const isAfter = (afterDate, beforeDate) => moment(afterDate).isAfter(beforeDate);

  const addDaysToCurrentDate = (days) => moment().add(days, 'days');

  return { addSecondsToCurrentTime, currentMomentDateTime, isAfter, addDaysToCurrentDate };
};
