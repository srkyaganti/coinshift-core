// eslint-disable-next-line import/no-self-import
const Web3 = require('web3');
const eip712 = require('eip-712');
const util = require('ethereumjs-util');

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

  const eipSign = (data, privateKey) => {
    console.log(data);
    data = eip712.getMessage(JSON.parse(data), true);
    const signedMessage = util.ecsign(data, Buffer.from(privateKey, 'hex'));
    const signedHash = util.toRpcSig(signedMessage.v, signedMessage.r, signedMessage.s).toString('hex');
    console.log('signature :: ', signedHash);
    return signedHash;
  };

  const eipVerify = (signature, signingData) => {
    signingData = eip712.getMessage(JSON.parse(signingData), true);
    const sigDecoded = util.fromRpcSig(signature);
    const recoveredPub = util.ecrecover(Buffer.from(signingData, 'hex'), sigDecoded.v, sigDecoded.r, sigDecoded.s);
    const recoveredAddress = toCheckSum(`0x${util.pubToAddress(recoveredPub).toString('hex')}`);
    return recoveredAddress;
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
    eipSign,
    eipVerify,
  };
};
