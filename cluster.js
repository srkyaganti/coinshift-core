const cluster = require('node:cluster');
const { cpus } = require('node:os');
const process = require('node:process');
const { resolve } = require('src/container');
const tracer = require('dd-trace').init();

const numCPUs = cpus().length;

const app = resolve('app');

if (cluster.isPrimary) {
  console.log(`Primary ${process.pid} is running`);

  // Fork workers.
  for (let i = 0; i < numCPUs; i++) {
    cluster.fork();
  }

  cluster.on('exit', (worker) => {
    console.log(`worker ${worker.process.pid} died`);
  });
} else {
  const environment = process.env.NODE_ENV || 'local';
  if (environment.indexOf('staging') >= 0 || environment.indexOf('development') >= 0 || environment.indexOf('production') >= 0) {
    tracer.init({ analytics: true, runtimeMetrics: true, logInjection: true });
  }

  app.start().catch((error) => {
    app.logger.error(error.stack);
    process.exit();
  });
}
