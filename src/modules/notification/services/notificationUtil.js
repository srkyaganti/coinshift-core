import { define } from '../../../containerHelper';
const expr = require('expression-eval');
const _ = require('lodash');

module.exports = define('notificationUtilService', ({ logger, configMasterService }) => {
  const getProviderConfig = async (defaultAccount, provider, providerConfigType) => {
    try {
      logger.info(`defaultAccount ---- ${defaultAccount}`);
      if (defaultAccount) {
        const config = await configMasterService.getConfigByName(defaultAccount, providerConfigType);
        if (config) {
          return JSON.parse(config);
        }
      }
      let config = await configMasterService.getConfigByName(`DEFAULT_${providerConfigType}_${provider}`, providerConfigType);
      logger.info(`selected Provider Config -- DEFAULT_${providerConfigType}_${provider}`);
      if (config) {
        return config;
      }
    } catch (error) {
      logger.error(`Error while getting config for ${provider} is :: ${{ providerConfigType, defaultAccount }}`);
    }
  };

  const parseConfig = async (notificationConfig, data) => {
    let response = {};
    let toField, toDialCode, countryCode;
    if (notificationConfig && data) {
      if (notificationConfig.template) {
        notificationConfig.template = notificationConfig.template.trim();
      }
      const nconfig = _.cloneDeep(notificationConfig.config);
      if (nconfig.toExpr) {
        toField = _getField(nconfig.variables, data, 'toExpr');
        if (!Array.isArray(toField)) {
          toField = [toField];
        }
      }
      if (nconfig.toDialCodeExpr) {
        toDialCode = _getField(nconfig.variables, data, 'toDialCodeExpr');
        if (!Array.isArray(toDialCode)) {
          toDialCode = [toDialCode];
        }
      }

      if (nconfig.toExpr || nconfig.countryCodeExpr) {
        countryCode = getCountryCodeExpr(nconfig, data);
      }

      const variables = await parseTemplateVariables(notificationConfig, nconfig, data);

      response = {
        ...nconfig,
        variables,
        toField,
        toDialCode,
        countryCode,
      };
    }

    return response;
  };

  const parseTemplateVariables = async (notificationConfig, nconfig, data) => {
    const { notificationType, templateType, template, name: notificationName } = notificationConfig;
    try {
      const { notificationType, templateType, template, name: notificationName } = notificationConfig;
      let configVariables = nconfig.variables;
      let response = {};
      console.log('configVariables---', configVariables);
      if (configVariables) {
        for (let i in configVariables) {
          const v = configVariables[i];
          const key = getKeyName(notificationType, v);
          response[key] = await getValue(v, data, notificationType, notificationName, templateType);
        }
      }
      return response;
    } catch (err) {
      logger.error(`Notification name:${notificationName}, type:${notificationType} ==== error in parseTemplateVariables====== `, err.stack);
    }
  };

  const getKeyName = (notificationType, param) => {
    if (notificationType === 'whatsapp' && param.index !== undefined) {
      return param.index;
    }
    return param.key;
  };

  const getValue = async (variableConfig, data, notiType, notificationName, templateType) => {
    let value = '';
    console.log('variableConfig.valueExpr--', variableConfig.valueExpr, data);
    let ast = expr.parse(variableConfig.valueExpr);
    value = getSanitizedValue(notiType, expr.eval(ast, data), variableConfig);
    return value;
  };

  const getSanitizedValue = (notificationType, val, variableConfig) => {
    if (notificationType === 'whatsapp') {
      if (typeof val === 'string') {
        val = val.replace(/\s\s+|\t/g, ' ');
      }
      if (variableConfig.isBold) {
        return `*${val}*`;
      }
    }
    return val;
  };

  const _getField = (config, data, fieldName) => {
    try {
      const configVar = config[fieldName];
      if (configVar) {
        if (configVar instanceof Array) {
          const configResolver = configVar.map((config) => {
            const ast = expr.parse(config);
            return expr.eval(ast, data);
          });
          return configResolver;
        }
        const ast = expr.parse(configVar);
        return expr.eval(ast, data);
      }
    } catch (e) {}

    return null;
  };

  const getCountryCodeExprKey = (config) => {
    let countryCodeExpr = config['countryCodeExpr'];
    if (!countryCodeExpr) {
      let toExpr = null;
      if (config['toExpr']) {
        toExpr = config['toExpr'];
        if (Array.isArray(toExpr)) {
          toExpr = toExpr[0];
        }
        if (toExpr.indexOf('.') > 0) {
          countryCodeExpr = toExpr.substring(0, toExpr.lastIndexOf('.')) + '.countryCode';
        } else {
          countryCodeExpr = 'countryCode';
        }
      }
    }
    return countryCodeExpr;
  };

  const getCountryCodeExpr = (config, eventData) => {
    try {
      let countryCodeExpr = getCountryCodeExprKey(config);
      if (countryCodeExpr) {
        let ast = expr.parse(countryCodeExpr);
        let result = expr.eval(ast, eventData);
        if (!result && countryCodeExpr.endsWith('countryCode')) {
          countryCodeExpr = countryCodeExpr.substring(0, countryCodeExpr.length - 11) + 'country_code';
          ast = expr.parse(countryCodeExpr);
          result = expr.eval(ast, eventData);
        }
        return result;
      }
      return null;
    } catch (err) {
      logger.error(`Error in getCountryCodeExpr ${JSON.stringify(err)}`);
    }
  };

  return {
    getProviderConfig,
    parseConfig,
  };
});
