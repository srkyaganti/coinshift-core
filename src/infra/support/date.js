const moment = require('moment');

module.exports = () => {
  const addSecondsToCurrentTime = (seconds, date) => moment(date).add(seconds, 'seconds');

  const timestampToDate = (timestamp) => moment.unix(timestamp).toDate();

  const timestampToMomentDate = (timestamp) => moment.unix(timestamp);

  const currentMomentDateTime = () => moment();

  const isAfter = (afterDate, beforeDate) => moment(afterDate).isAfter(beforeDate);

  const addDaysToCurrentDate = (days) => moment().add(days, 'days');

  const formatDate = (momentDate, format) => momentDate.format(format);

  const endOfDay = (date) => moment(date).endOf('day');

  const startOfDay = (date) => moment(date).startOf('day');

  return {
    timestampToMomentDate,
    endOfDay,
    startOfDay,
    timestampToDate,
    addSecondsToCurrentTime,
    currentMomentDateTime,
    isAfter,
    addDaysToCurrentDate,
    formatDate,
  };
};
