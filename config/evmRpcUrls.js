const apiKey = process.env.INFURA_API_KEY;

module.exports = {
  1: `https://mainnet.infura.io/v3/${apiKey}`,
  4: `https://rinkeby.infura.io/v3/${apiKey}`,
  137: `https://polygon-mainnet.infura.io/v3/${apiKey}`
};