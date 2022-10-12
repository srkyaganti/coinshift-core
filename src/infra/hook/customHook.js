module.exports = ({ logger }) => {
  const map = new Map();

  const register = async function (hook, fn) {
    if (!map.has(hook)) {
      map.set(hook, fn);
    } else {
      logger.error(`HookName ${hook} already defined. Please choose another one`);
      process.exit(1);
    }
  };

  const before =
    (hook, fn) =>
    async (...args) => {
      const exist = map.has(hook);
      if (!exist) {
        logger.error(`HookName ${hook} not registered`);
        process.exit(1);
      }
      try {
        const beforeFn = map.get(hook);
        const result = await beforeFn(...args);
        return fn(result);
      } catch (error) {
        return fn(...args);
      }
    };

  const after =
    (hook, fn) =>
    async (...args) => {
      const exist = map.has(hook);
      if (!exist) {
        logger.error(`HookName ${hook} not registered`);
        process.exit(1);
      }
      try {
        const afterFn = map.get(hook);
        const result = await fn(...args);
        return afterFn(result);
      } catch (error) {
        return fn(...args);
      }
    };

  return { register, before, after };
};
