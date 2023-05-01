const { define } = require('src/containerHelper');
const expr = require('expression-eval');
const ejs = require('ejs');
const { clone } = require('ramda');

module.exports = define(
  'notificationUtilService',
  ({ logger, configMasterService, transactionService, accountService, userService, organisationService, config, gnosisService }) => {
    const getKeyName = (notificationType, param) => {
      if (notificationType === 'whatsapp' && param.index !== undefined) {
        return param.index;
      }
      return param.key;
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

    const getValue = async (variableConfig, data, notiType) => {
      let value = '';
      const ast = expr.parse(variableConfig.valueExpr);
      value = getSanitizedValue(notiType, expr.eval(ast, data), variableConfig);
      if (variableConfig.isEjs) {
        value = ejs.render(value, data);
      }
      return value;
    };

    const _getField = (config, data, fieldName) => {
      const configVar = config[fieldName];
      if (configVar) {
        if (configVar instanceof Array) {
          const configResolver = configVar.map((itemConfig) => {
            const ast = expr.parse(itemConfig);
            return expr.eval(ast, data);
          });
          return configResolver;
        }
        const ast = expr.parse(configVar);
        return expr.eval(ast, data);
      }

      return null;
    };

    const getCountryCodeExprKey = (config) => {
      let { countryCodeExpr } = config;
      if (!countryCodeExpr) {
        let toExpr = null;
        if (config.toExpr) {
          toExpr = config.toExpr;
          if (Array.isArray(toExpr)) {
            [toExpr] = toExpr;
          }
          if (toExpr.indexOf('.') > 0) {
            countryCodeExpr = `${toExpr.substring(0, toExpr.lastIndexOf('.'))}.countryCode`;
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
            countryCodeExpr = `${countryCodeExpr.substring(0, countryCodeExpr.length - 11)}country_code`;
            ast = expr.parse(countryCodeExpr);
            result = expr.eval(ast, eventData);
          }
          return result;
        }
      } catch (err) {
        logger.error(`Error in getCountryCodeExpr ${JSON.stringify(err)}`);
      }
      return null;
    };

    const parseTemplateVariables = async (notificationConfig, nconfig, data) => {
      const { notificationType, name: notificationName } = notificationConfig;
      try {
        const configVariables = nconfig.variables;
        const response = {};
        if (configVariables) {
          for (const i in configVariables) {
            const v = configVariables[i];
            const key = getKeyName(notificationType, v);
            response[key] = await getValue(v, data, notificationType);
          }
        }
        return response;
      } catch (err) {
        logger.error(`Notification name:${notificationName}, type:${notificationType} ==== error in parseTemplateVariables====== `, err);
        return [];
      }
    };

    const getProviderConfig = async (defaultAccount, provider, providerConfigType) => {
      try {
        logger.info(`defaultAccount ---- ${defaultAccount}`);
        if (defaultAccount) {
          const config = await configMasterService.getConfigByName(defaultAccount, providerConfigType);
          if (config) {
            return JSON.parse(config);
          }
        }
        const config = await configMasterService.getConfigByName(`DEFAULT_${providerConfigType}_${provider}`, providerConfigType);
        logger.info(`selected Provider Config -- DEFAULT_${providerConfigType}_${provider}`);
        if (config) {
          return config;
        }
      } catch (error) {
        logger.error(`Error while getting config for ${provider} is :: ${{ providerConfigType, defaultAccount }}`);
        throw error;
      }
      return {};
    };

    const parseConfig = async (notificationConfig, data) => {
      let response = {};
      let toField;
      let toDialCode;
      let countryCode;
      if (notificationConfig && data) {
        if (notificationConfig.template) {
          notificationConfig.template = notificationConfig.template.trim();
        }
        const nconfig = clone(notificationConfig.config);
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

    const parseActionConfig = async (actionConfig, data, notificationName, notificationType) => {
      try {
        const response = {};
        if (actionConfig.actionVariables) {
          const { actionVariables } = actionConfig;
          for (const i in actionVariables) {
            const v = actionVariables[i];
            const key = getKeyName(notificationType, v);
            response[key] = await getValue(v, data, notificationType);
          }
          return response;
        }
        logger.info(`Notification name:${notificationName}, type:${notificationType} ==== actionConfig missing `);
        return null;
      } catch (err) {
        logger.error(`Notification name:${notificationName}, type:${notificationType} ==== error in parseActionConfig====== `, err);
        return [];
      }
    };

    const enrichSlackNotificationData = async (variables, notificationData) => {
      const organisationData = {};
      let transactionData;
      const accountData = {};
      const userData = {};

      if (variables.accountId) {
        const account = await accountService.findAccountById(variables.accountId);
        if (account) {
          accountData.accountId = account.id;
          accountData.name = account.name ? account.name : 'NA';
          accountData.accountAddress = account.accountAddress;
          accountData.networkId = account.networkId;
          // for threshold;
          if (!!accountData.accountAddress) {
            const safeOwnersResult = await gnosisService.getSafeOwners({
              requests: [{ safeAddress: account.accountAddress, networkId: account.networkId }],
            });
            const { threshold } = safeOwnersResult[account.accountAddress][account.networkId];
            accountData.threshold = threshold;
          }
        }
      }
      if (variables.userId) {
        const user = await userService.findUserByUserId(variables.userId);
        if (user) {
          userData.name = user.name;
          userData.email = user.email;
          userData.walletAddress = user.walletAddress;
          userData.title = user.user_additional_info.title;
        }
      }
      if (variables.organisationId) {
        const organisation = await organisationService.findOrgById(variables.organisationId);
        if (organisation) {
          organisationData.name = organisation.name;
          organisationData.slug = organisation.slug;
        }
      }

      if (variables.transactionId) {
        const transaction = await transactionService.findTransactionById(
          ['accountId', 'origin', 'executionPlatform', 'transactionType', 'transactionHash', 'metadata'],
          variables.transactionId
        );
        transactionData = {};
        if (transaction) {
          transactionData.accountId = transaction.accountId;
          transactionData.origin = transaction.origin;
          transactionData.executionPlatform = transaction.executionPlatform;
          transactionData.transactionType = transaction.transactionType;
          transactionData.id = variables.transactionId;
          const transactionHash = transaction.transactionHash ? transaction.transactionHash : notificationData.payload.transactionHash;
          if (transactionHash) {
            const { networkId } = accountData;
            transactionData.exploreUrl = `${config.networks[networkId].exploreUrl}/${transactionHash}`;
          }
          if (variables.fiatBalance) {
            transactionData.fiatBalance = variables.fiatBalance;
          }
          if (transaction.metadata?.appMeta) {
            transactionData.appMeta = transaction.metadata.appMeta;
          }
        }
      }

      delete notificationData?.payload?.body?.feMetaData;
      delete notificationData?.payload?.body?.notes;
      return {
        payload: notificationData.payload,
        event: variables.event,
        description: variables.description,
        organisationData,
        transactionData,
        accountData,
        userData,
      };
    };

    const enrichNotificationData = async (notificationData) => notificationData;

    return {
      getProviderConfig,
      parseConfig,
      parseActionConfig,
      enrichSlackNotificationData,
      enrichNotificationData,
    };
  }
);
