const { define } = require('src/containerHelper');

module.exports = define('indexerService', ({ config, httpClient }) => {
  const submitAccountsForIndexing = async (accounts) => {
    const response = await httpClient.post({
      url: `${config.indexer.endpoint}/api/v1/indexing`,
      data: accounts,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (response.status !== 200) {
      throw new Error(`Failed to submit accounts for indexing: ${JSON.stringify(response.data)}`);
    }
  };

  return {
    submitAccountsForIndexing,
  };
});
