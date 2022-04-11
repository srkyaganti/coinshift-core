/* eslint-disable */
const Web3 = require('web3');

module.exports = ({ logger }) => {
  const web3 = new Web3();

  const getRpcWeb3Instance = (url) => new Web3(new Web3.providers.HttpProvider(url));

  const getWsWeb3Instance = (url) => new Web3(new Web3.providers.WebsocketProvider(url));

  const sign = (message, privateKey) => web3.eth.accounts.sign(message, privateKey);

  const verify = (message, signature) => web3.eth.accounts.recover(message, signature);

  const ensResolver = (ens) => web3.eth.ens.getAddress(ens);

  const toCheckSum = (address) => {
    try {
      return web3.utils.toChecksumAddress(address);
    } catch (error) {
      return false;
    }
  };

  const checkCheckSum = (address) => {
    try {
      return web3.utils.checkAddressChecksum(address);
    } catch (error) {
      return false;
    }
  };

  return {
    web3,
    sign,
    verify,
    getRpcWeb3Instance,
    getWsWeb3Instance,
    toCheckSum,
    checkCheckSum,
    ensResolver,
  };
};
