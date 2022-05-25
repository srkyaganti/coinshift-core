// eslint-disable-next-line import/no-self-import
const Web3 = require('web3');
const eip712 = require('eip-712');
const util = require('ethereumjs-util');

module.exports = ({ logger, utils }) => {
  const web3 = new Web3();

  const getRpcWeb3Instance = (url) => new Web3(new Web3.providers.HttpProvider(url));

  const getWsWeb3Instance = async (url) => {
    let retries = 5;
    const retry = async (resolve, reject) => {
      retries++;
      const web3Instance = new Web3(new Web3.providers.WebsocketProvider(url));
      const promise = new Promise((res, rej) => {
        web3Instance.eth.net.isListening(async (error) => {
          if (error) {
            if (retries < 5) {
              logger.info('Retry Websocket Provider connection');
              utils.sleep(5000);
              await retry();
            } else {
              rej(error);
            }
          } else {
            logger.info('Websocket Provider connection established!');
            res(web3Instance);
          }
        });
      });
      return promise.then((res) => resolve(res)).catch((err) => reject(err));
    };
    try {
      return new Promise(retry);
    } catch (error) {
      return null;
    }
  };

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
    data = eip712.getMessage(JSON.parse(data), true);
    const signedMessage = util.ecsign(data, Buffer.from(privateKey, 'hex'));
    const signedHash = util.toRpcSig(signedMessage.v, signedMessage.r, signedMessage.s).toString('hex');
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
