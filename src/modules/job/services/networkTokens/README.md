# Getting Started

1. Create your auxiliary job under folder {network_type}/{feature}/index.js.
2. The job must return array of network tokens. Definition is as below

```
   {
      networkType: STRING,
      networkId: STRING
      name: STRING
      symbol: STRING
      address: STRING,
      source: STRING,
      sourceId: STRING,
      logoUrl: STRING,
   }
```

3. Define your config in networkTokenConfig with config, functionName and other parameters as defined.
4. Test the job using test case having name 'Sync Network Token' using MochaEplorer or simply using mocha.
