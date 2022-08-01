const { GraphQLClient } = require('graphql-request');

module.exports = ({ logger }) => {
  const get = ({ endpoint, query, headers = {} }) => {
    const graphQLClient = new GraphQLClient(endpoint, headers);
    return graphQLClient.request(query).catch((err) => {
      throw err;
    });
  };

  return { get };
};
