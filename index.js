const { resolve } = require('src/container');

const app = resolve('app');
const logger = resolve('logger');

const tracer = require('dd-trace').init({ logger });

const environment = process.env.NODE_ENV || 'development';
if (environment.indexOf('staging') >= 0 || environment.indexOf('development') >= 0 || environment.indexOf('production') >= 0) {
  tracer.init({
    analytics: true,
    runtimeMetrics: true,
    logInjection: true,
  });
}

app.start().catch((error) => {
  app.logger.error(error.stack);
  process.exit();
});
