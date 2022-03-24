// eslint-disable-next-line import/no-unresolved
const BigNumber = require('bignumber.js');

module.exports = () => {
  const multiply = (num1, num2) => {
    num1 = new BigNumber(num1);
    num2 = new BigNumber(num2);
    return num1.multipliedBy(num2);
  };

  const div = (num1, num2) => {
    num1 = new BigNumber(num1);
    num2 = new BigNumber(num2);
    return num1.div(num2);
  };

  const wrap = (num1) => new BigNumber(num1);

  return {
    multiply,
    wrap,
    div,
  };
};
