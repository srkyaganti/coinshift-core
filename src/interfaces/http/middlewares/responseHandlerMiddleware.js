module.exports = () => (req, res, next) => {
  const oldSend = res.send;
  res.send = function (data) {
    // if (data.errors) {
    // res.send = oldSend; // set function back to avoid the 'double-send'
    return res.send(data); // just call as normal with data
  };
  next();
};
