const { errorCodes } = require('./errorCodes');
const { networkTypes, networkIds } = require('./supportedNetworks');

module.exports = {
    ...errorCodes,
    networkTypes,
    networkIds
}