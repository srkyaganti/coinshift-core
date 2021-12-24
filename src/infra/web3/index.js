/* eslint-disable */
const { Web3: Web3Module } = require('web3');

module.exports = () => {
  const _web3 = new Web3Module();

  const sign = (message, privateKey) =>
    _web3.eth.accounts.sign(message, privateKey);

  const verify = (message, signature) =>
    _web3.eth.accounts.recover(message, signature);

  return {
    sign,
    verify,
  };
};
