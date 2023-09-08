const moment = require('moment');

module.exports = () => {
  const addSecondsToCurrentTime = (seconds, date) => moment(date).add(seconds, 'seconds');

  const timestampToDate = (timestamp) => moment.unix(timestamp).toDate();

  const timestampToMomentDate = (timestamp) => moment.unix(timestamp);

  const currentMomentDateTime = () => moment();

  const currentDayWithFormat = (format) => moment().format(format);

  const isAfter = (afterDate, beforeDate) => moment(afterDate).isAfter(beforeDate);

  const isBefore = (beforeDate, afterDate) => moment(beforeDate).isBefore(afterDate);

  const isSame = (date1, date2) => moment(date1).isSame(date2);

  const addDaysToCurrentDate = (days) => moment().add(days, 'days');

  const formatDate = (momentDate, format) => momentDate.format(format);

  const endOfDay = (date) => moment(date).endOf('day');

  const startOfDay = (date) => moment(date).startOf('day');

  const difference = (startDate, endDate) => {
    const duration = moment.duration(moment(endDate).diff(moment(startDate)));
    const seconds = duration.asSeconds();
    return seconds;
  };

  const momentify = (date) => moment(date);

  const mysqlDatetimeStringToDate = (mysqlDatetime) => moment(mysqlDatetime, 'YYYY-MM-DD HH:mm:ss').toDate();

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
    difference,
    momentify,
    mysqlDatetimeStringToDate,
    isBefore,
    isSame,
    currentDayWithFormat,
  };
};
