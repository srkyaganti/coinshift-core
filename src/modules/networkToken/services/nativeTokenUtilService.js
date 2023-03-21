const { define } = require('src/containerHelper');

module.exports = define(
  'nativeTokenUtilService',
  ({
    web3,
    config,
    CustomError,
    constants: { TOKEN_NOT_FOUND, RPC_URL_NOT_FOUND },
    abis: {
      evm: { erc20: erc20Abi },
    },
  }) => {
    const getTokenInfo = async ({ networkId, tokenAddress }) => {
      const rpcUrl = config?.networks[networkId]?.networkRpcUrl;
      if (!rpcUrl) {
        throw new CustomError(RPC_URL_NOT_FOUND.code, RPC_URL_NOT_FOUND.status, `RPC Url not found for networkId: ${networkId}`);
      }
      const web3RpcInstance = web3.getRpcWeb3Instance(rpcUrl);
      let erc20Contract;
      try {
        erc20Contract = new web3RpcInstance.eth.Contract(erc20Abi, tokenAddress);
        const [decimals, symbol, name] = await Promise.all([
          erc20Contract.methods.decimals().call(),
          erc20Contract.methods.symbol().call(),
          erc20Contract.methods.name().call(),
        ]);
        if (decimals && symbol) {
          return {
            success: true,
            decimals,
            symbol,
            name: name ?? symbol,
          };
        }
      } catch (e) {
        const message = `Something went wrong while fetching token address for - networkId:${networkId} and tokenContractAddress: ${tokenAddress}`;
        throw new CustomError(TOKEN_NOT_FOUND.code, TOKEN_NOT_FOUND.status, message);
      }
      return {
        success: false,
      };
    };

    const getNativeTokenInfo = (networkId) => {
      switch (parseInt(networkId, 10)) {
        case 1:
          return {
            id: '1_0x0000000000000000000000000000000000000000',
            isActive: 1,
            symbol: 'ETH',
            name: 'Ethereum',
            decimal: 18,
            networkId: '1',
            sourceId: 'weth',
            address: web3.toCheckSum('0x0000000000000000000000000000000000000000'),
            logoUrl: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png?1595348880',
            networkType: 'evm',
            source: 'COIN_GECKO',
            priceSource: 'COIN_GECKO',
            priceSourceId: 'weth',
            nativeTokenPriceNetworkId: '1',
            nativeTokenPriceTokenAddress: web3.toCheckSum('0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2'),
          };
        case 4:
          return {
            id: '4_0x0000000000000000000000000000000000000000',
            isActive: 1,
            symbol: 'ETH',
            name: 'Ethereum',
            decimal: 18,
            networkId: '4',
            sourceId: 'weth',
            address: web3.toCheckSum('0x0000000000000000000000000000000000000000'),
            logoUrl: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png?1595348880',
            networkType: 'evm',
            source: 'COIN_GECKO',
            priceSource: 'COIN_GECKO',
            priceSourceId: 'weth',
            nativeTokenPriceNetworkId: '1',
            nativeTokenPriceTokenAddress: web3.toCheckSum('0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2'),
          };
        case 5:
          return {
            id: '5_0x0000000000000000000000000000000000000000',
            isActive: 1,
            symbol: 'ETH',
            name: 'Ethereum',
            decimal: 18,
            networkId: '5',
            sourceId: 'weth',
            address: web3.toCheckSum('0x0000000000000000000000000000000000000000'),
            logoUrl: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png?1595348880',
            networkType: 'evm',
            source: 'COIN_GECKO',
            priceSource: 'COIN_GECKO',
            priceSourceId: 'weth',
            nativeTokenPriceNetworkId: '1',
            nativeTokenPriceTokenAddress: web3.toCheckSum('0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2'),
          };
        case 10:
          return {
            id: '10_0x0000000000000000000000000000000000000000',
            isActive: 1,
            symbol: 'OETH',
            name: 'Ethereum',
            decimal: 18,
            networkId: '10',
            sourceId: 'weth',
            address: web3.toCheckSum('0x0000000000000000000000000000000000000000'),
            logoUrl: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png?1595348880',
            networkType: 'evm',
            source: 'COIN_GECKO',
            priceSource: 'COIN_GECKO',
            priceSourceId: 'weth',
            nativeTokenPriceNetworkId: '1',
            nativeTokenPriceTokenAddress: web3.toCheckSum('0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2'),
          };
        case 56:
          return {
            id: '56_0x0000000000000000000000000000000000000000',
            isActive: 1,
            symbol: 'BNB',
            name: 'BNB',
            decimal: 18,
            networkId: '56',
            sourceId: 'wbnb',
            address: web3.toCheckSum('0x0000000000000000000000000000000000000000'),
            logoUrl: 'https://assets.coingecko.com/coins/images/825/small/bnb-icon2_2x.png?1644979850',
            networkType: 'evm',
            source: 'COIN_GECKO',
            priceSource: 'COIN_GECKO',
            priceSourceId: 'wbnb',
            nativeTokenPriceNetworkId: '56',
            nativeTokenPriceTokenAddress: web3.toCheckSum('0xbb4cdb9cbd36b01bd1cbaebf2de08d9173bc095c'),
          };
        case 137:
          return {
            id: '137_0x0000000000000000000000000000000000000000',
            isActive: 1,
            symbol: 'MATIC',
            name: 'Polygon',
            decimal: 18,
            networkId: '137',
            sourceId: 'matic-network',
            address: web3.toCheckSum('0x0000000000000000000000000000000000000000'),
            logoUrl: 'https://assets.coingecko.com/coins/images/4713/small/matic-token-icon.png?1624446912',
            networkType: 'evm',
            source: 'COIN_GECKO',
            priceSource: 'COIN_GECKO',
            priceSourceId: 'matic-network',
            nativeTokenPriceNetworkId: '137',
            nativeTokenPriceTokenAddress: web3.toCheckSum('0x0000000000000000000000000000000000001010'),
          };
        case 43114:
          return {
            id: '43114_0x0000000000000000000000000000000000000000',
            isActive: 1,
            symbol: 'AVAX',
            name: 'Avalanche',
            decimal: 18,
            networkId: '43114',
            sourceId: 'avalanche-2',
            address: web3.toCheckSum('0x0000000000000000000000000000000000000000'),
            logoUrl: 'https://assets.coingecko.com/coins/images/12559/small/coin-round-red.png',
            networkType: 'evm',
            source: 'COIN_GECKO',
            priceSource: 'COIN_GECKO',
            priceSourceId: 'avalanche-2',
            nativeTokenPriceNetworkId: '137',
            nativeTokenPriceTokenAddress: web3.toCheckSum('0x2c89bbc92bd86f8075d1decc58c7f4e0107f286b'),
          };
        case 42161:
          return {
            id: '42161_0x0000000000000000000000000000000000000000',
            isActive: 1,
            symbol: 'AETH',
            name: 'Ethereum',
            decimal: 18,
            networkId: '42161',
            sourceId: 'weth',
            address: web3.toCheckSum('0x0000000000000000000000000000000000000000'),
            logoUrl: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png?1595348880',
            networkType: 'evm',
            source: 'COIN_GECKO',
            priceSource: 'COIN_GECKO',
            priceSourceId: 'weth',
            nativeTokenPriceNetworkId: '1',
            nativeTokenPriceTokenAddress: web3.toCheckSum('0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2'),
          };
        case 100:
          return {
            id: '100_0x0000000000000000000000000000000000000000',
            isActive: 1,
            symbol: 'XDAI',
            name: 'XDAI',
            decimal: 18,
            networkId: '100',
            sourceId: 'xdai',
            address: web3.toCheckSum('0x0000000000000000000000000000000000000000'),
            logoUrl: 'https://assets.coingecko.com/coins/images/11062/small/Identity-Primary-DarkBG.png?1638372986',
            networkType: 'evm',
            source: 'COIN_GECKO',
            priceSource: 'COIN_GECKO',
            priceSourceId: 'xdai',
            nativeTokenPriceNetworkId: '100',
            nativeTokenPriceTokenAddress: web3.toCheckSum('0xe91D153E0b41518A2Ce8Dd3D7944Fa863463a97d'),
          };
        default:
          throw new Error(`Unsupported networkId`);
      }
    };

    return {
      getNativeTokenInfo,
      getTokenInfo,
    };
  }
);
