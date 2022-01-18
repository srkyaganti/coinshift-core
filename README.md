# Coinshift Core Backend

> RESTful API for coinshift-core.

## Overview

- uses Node.js > v12
- written using ES6
- uses yarn for package dependency management
- uses [JavaScript Standard Style](http://standardjs.com/)
- uses `sequelize` as ORM for database
- uses `redis` as ORM for cache
- uses `node-cron` as Job Manager
- PUB-SUB module with sqs backed up
- uses `mocha` for test cases
- uses `eslint` for linting and `prettier` for formatting.
- Filename convention are `camelCase`

## Development Environment Setup

Make sure you have `yarn`, and at least `node v14.x`

### Note:

If you need database connectivity, MySQL is supported by default as it uses `sequelize` as ORM.

## Setup

1. Clone the repository with `git clone https://github.com/Multisafe/coinshift-core-v2.git`
2. Install the dependencies with YARN.
3. Install mysql and redis.
4. Create an empty database according to your preference.
5. Create .env and populate it with the correct credentials and settings of your preferred database.
6. Run database migrations using mocha with test case name `Database Migration`.
7. Run the application in development mode with `yarn start_dev`.
8. Access `http://localhost:<PORT>` and you're ready to go!

### VSCODE Plugins

1. Mocha Test Explorer for running test cases.

### VSCode Launch configuration

Create empty file .vscode/launch.json

```json
{
  // Use IntelliSense to learn about possible attributes.
  // Hover to view descriptions of existing attributes.
  // For more information, visit: https://go.microsoft.com/fwlink/?linkid=830387
  "version": "0.2.0",
  "configurations": [
    {
      "type": "node",
      "request": "launch",
      "name": "Coinshift V2",
      "skipFiles": ["<node_internals>/**"],
      "restart": true,
      "env": {
        "NODE_PATH": ".",
        "NODE_ENV": "development"
      },
      "runtimeArgs": ["--harmony", "--no-deprecation"],
      "protocol": "inspector",
      "smartStep": true,
      "program": "${workspaceFolder}/start.js"
    },
    {
      "type": "node",
      "request": "launch",
      "name": "Mocha Tests",
      "env": {
        "NODE_PATH": ".",
        "NODE_ENV": "test"
      },
      "program": "${workspaceFolder}/node_modules/.bin/mocha",
      "args": [
        "--require",
        "@babel/register",
        "${workspaceFolder}/test/setup.js",
        "${workspaceFolder}/test/unit/*.spec.js"
      ],
      "internalConsoleOptions": "openOnSessionStart"
    }
  ]
}
```
