const Web3 = require('web3');

module.exports = () => {
  const web3 = new Web3();

  const sign = (message, privateKey) => {
    return web3.eth.accounts.sign(message, privateKey);
  };

  const verify = (message, signature) => {
    return web3.eth.accounts.recover(message, signature);
  };

  return {
    sign,
    verify,
  };
};
