const gnosisSafeV130 = require('./v1.3.0/gnosis_safe.json');
const gnosisSafeL2V130 = require('./v1.3.0/gnosis_safe_l2.json');
const proxyFactoryV130 = require('./v1.3.0/proxy_factory.json');
const multiSendV130 = require('./v1.3.0/multi_send.json');

const gnosisSafeV120 = require('./v1.2.0/gnosis_safe.json');

const v130 = {
  gnosisSafe: gnosisSafeV130,
  gnosisSafeL2: gnosisSafeL2V130,
  proxyFactory: proxyFactoryV130,
  multiSend: multiSendV130,
};

const v120 = {
  gnosisSafe: gnosisSafeV120,
};

module.exports = {
  'v1.3.0': v130,
  'v1.2.0': v120,
  latest: v130,
};
