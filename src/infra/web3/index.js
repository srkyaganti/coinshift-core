/* eslint-disable */
const Web3 = require('web3');

module.exports = () => {
  const web3 = new Web3();

  const getRpcWeb3Instance = (url) => {
    return new Web3(new Web3.providers.HttpProvider(url));
  };

  const getWsWeb3Instance = (url) => {
    new Web3(new Web3.providers.WebsocketProvider(url));
  };

  const sign = (message, privateKey) =>
    _web3.eth.accounts.sign(message, privateKey);

  const verify = (message, signature) =>
    _web3.eth.accounts.recover(message, signature);

  return {
    web3,
    sign,
    verify,
    getRpcWeb3Instance,
    getWsWeb3Instance,
  };
};
