const erc20 = require('./erc20.json');
const superToken = require('./superToken.json');
const superfluidHost = require('./superfluidHost.json');
const constantFlowAgreement = require('./constantFlowAgreement.json');
const strollerManager = require('./stroller.json');
const gelatoOps = require('./ops.json');
const uniswapV2Router02 = require('./uniswap/v2/router02.json');
const uniswapV2Router01 = require('./uniswap/v2/router01.json');
const uniswapV3SwapRouter = require('./uniswap/v3/swapRouter.json');
const aaveImplV3 = require('./aave/aaveImplV3.json');
const aavePoolV2 = require('./aave/aavePoolV2.json');
const aaveWrappedTokenGatewayV3 = require('./aave/aaveWrappedTokenGatewayV3.json');
const aaveWrappedTokenGatewayV2 = require('./aave/aaveWrappedTokenGatewayV2.json');

module.exports = {
  erc20,
  superToken,
  superfluidHost,
  constantFlowAgreement,
  strollerManager,
  gelatoOps,
  uniswap: {
    v2: {
      router01: uniswapV2Router01,
      router02: uniswapV2Router02,
    },
    v3: {
      swapRouter: uniswapV3SwapRouter,
    },
  },
  aave: {
    aaveImplV3,
    aavePoolV2,
    aaveWrappedTokenGatewayV3,
    aaveWrappedTokenGatewayV2,
  },
};
