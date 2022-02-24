/* eslint-disable consistent-return */
const { UNAUTHORIZED } = require('http-status');

module.exports =
  ({
    roleManagementService,
    constants: { ENTITY_NOT_FOUND, RESOURCE_FORBIDDEN, AUTHORIZATION_FAILED, USER_ROLES },
    response: { Fail },
    utils,
    logger,
  }) =>
  async (req, res, next) => {
    const { organisation, role } = req.user;
    if (!organisation) {
      return res.status(UNAUTHORIZED).send(
        Fail({
          code: ENTITY_NOT_FOUND.code,
          status: ENTITY_NOT_FOUND.status,
          description: 'Please pass organisation id. Please Generate token after selecting organisation',
        })
      );
    }
    const { id: roleId, name: roleName } = role;
    if (roleName !== USER_ROLES.SUPER_ADMIN) {
      const resourcePermissions = await roleManagementService.getAllResourcesOfGivenRole(roleId);
      if (!resourcePermissions.has(`${req.resource.module}_${req.resource.actionName}`)) {
        return res.status(RESOURCE_FORBIDDEN.status).send(
          Fail({
            code: RESOURCE_FORBIDDEN.code,
            status: RESOURCE_FORBIDDEN.status,
            description: 'You are not allowed to access the resource',
          })
        );
      }
      const resourcePermissionVal = resourcePermissions.get(`${req.resource.module}_${req.resource.actionName}`);
      req.resource.allowedFields = resourcePermissionVal.allowedFields;
      if (req.resource.permissionRules) {
        const evalExpressionContextData = {};
        const contextDataList = req.resource.permissionRulesContextData;
        if (contextDataList) {
          for (const contextData of contextDataList) {
            for (const [ruleKey, expression] of Object.entries(contextData)) {
              evalExpressionContextData[ruleKey] = utils.evalExprAndReturnVal(expression, {
                user: req.user,
                body: req.body,
                params: req.params,
                query: req.query,
              });
            }
          }
        } else {
          logger.error(`Please define rule context for action Name :: ${req.resource.actionName}`);
        }
        const isNotAllowed = utils.hasPermission(req.resource.permissionRules, evalExpressionContextData);
        if (isNotAllowed) {
          return res.status(UNAUTHORIZED).send(
            Fail({
              code: AUTHORIZATION_FAILED.code,
              status: AUTHORIZATION_FAILED.status,
              description: 'You are not eligible to access the resource',
            })
          );
        }
      }
    }
    next();
  };
