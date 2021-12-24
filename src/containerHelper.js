/* eslint-disable */
const { RESOLVER } = require('awilix');
/**
 * This is function that can be used to make function compatible with DI awilix
 * @param {Name for the DI container} name
 * @param {} fn
 */
module.exports = {
  define: (name, fn) => {
    fn[RESOLVER] = {
      name,
    };
    return fn;
  },
};
