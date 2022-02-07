module.exports = () => (req, res, next) => {
  const oldSend = res.send;
  res.send = function (data) {
    if (typeof data === 'string') {
      const responseData = JSON.parse(data);
      if (responseData.data) {
        console.log(responseData.data); // do something with the data
      }
      res.send = oldSend; // set function back to avoid the 'double-send'
      return res.send(data);
    }
    res.send = oldSend;
    return res.send(data);
  };
  next();
};
