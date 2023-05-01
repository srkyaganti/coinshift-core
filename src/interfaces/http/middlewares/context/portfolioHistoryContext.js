const { createPortfolioHistoryRequest } = require('../validators/schemas/portfolioHistory');

const MODULE = 'PORTFOLIO_HISTORY';

module.exports = {
  post: {
    '/V1/reporting/portfolio-history': {
      module: MODULE,
      schema: createPortfolioHistoryRequest,
      actionName: 'CREATE_PORTFOLIO_HISTORY',
      description: 'Create portfolio history',
    },
  },
  get: {
    '/V1/reporting/portfolio-history/:jobId': {
      module: MODULE,
      actionName: 'GET_PORTFOLIO_HISTORY_BY_ID',
      description: 'Get portfolio history by id',
    },
    '/V1/reporting/portfolio-history/:jobId/data': {
      module: MODULE,
      actionName: 'GET_PORTFOLIO_HISTORY_DATA_BY_ID',
      description: 'Get portfolio history data by id',
    },
    '/V1/reporting/portfolio-history/list': {
      module: MODULE,
      actionName: 'LIST_PORTFOLIO_HISTORY',
      description: 'List portfolio history by organisation',
    },
  },
};
