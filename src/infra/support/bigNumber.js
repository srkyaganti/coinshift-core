// eslint-disable-next-line import/no-unresolved
const BigNumber = require('bignumber.js');

module.exports = () => {
  const multiply = (num1, num2) => {
    num1 = BigNumber.isBigNumber(num1) ? num1 : new BigNumber(num1);
    num2 = BigNumber.isBigNumber(num2) ? num2 : new BigNumber(num2);
    return num1.multipliedBy(num2);
  };

  const div = (num1, num2) => {
    num1 = BigNumber.isBigNumber(num1) ? num1 : new BigNumber(num1);
    num2 = BigNumber.isBigNumber(num2) ? num2 : new BigNumber(num2);
    return num1.div(num2);
  };

  const add = (num1, num2) => {
    num1 = BigNumber.isBigNumber(num1) ? num1 : new BigNumber(num1);
    num2 = BigNumber.isBigNumber(num2) ? num2 : new BigNumber(num2);
    return num1.plus(num2);
  };

  const wrap = (num1) => new BigNumber(num1);

  const toFixed = (num1) => (BigNumber.isBigNumber(num1) ? num1.toFixed() : new BigNumber(num1).toFixed());

  const pow = (num1, num2) => {
    num1 = BigNumber.isBigNumber(num1) ? num1 : new BigNumber(num1);
    num2 = BigNumber.isBigNumber(num2) ? num2 : new BigNumber(num2);
    return num1.pow(num2);
  };

  return { multiply, wrap, div, add, toFixed, pow };
};
