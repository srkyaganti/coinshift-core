/* eslint-disable */
const Web3 = require('web3');

module.exports = () => {
  const _web3 = new Web3();

  const sign = (message, privateKey) =>
    _web3.eth.accounts.sign(message, privateKey);

  const verify = (message, signature) =>
    _web3.eth.accounts.recover(message, signature);

  return {
    sign,
    verify,
  };
};
