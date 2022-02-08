/* eslint-disable consistent-return */
const { UNAUTHORIZED } = require('http-status');

module.exports =
  ({ roleManagementService, constants: { ENTITY_NOT_FOUND, RESOURCE_FORBIDDEN, AUTHORIZATION_FAILED }, response: { Fail }, utils }) =>
  async (req, res, next) => {
    const { organization, role } = req.user;
    if (!organization) {
      return res.status(UNAUTHORIZED).send(
        Fail({
          code: ENTITY_NOT_FOUND.code,
          status: ENTITY_NOT_FOUND.status,
          description: 'Please pass organization id. Please Generate token after selecting organization',
        })
      );
    }
    const { roleId } = role;
    const resourcePermissions = await roleManagementService.getAllResourcesOfGivenRole(roleId);
    if (!resourcePermissions.has(`${req.resource.module}-${req.resource.actionName}`)) {
      return res.status(RESOURCE_FORBIDDEN.status).send(
        Fail({
          code: RESOURCE_FORBIDDEN.code,
          status: RESOURCE_FORBIDDEN.status,
          description: 'You are not allowed to access the resource',
        })
      );
    }
    const resourcePermissionVal = resourcePermissions.get(`${req.resource.module}-${req.resource.actionName}`);
    req.resource.allowedFields = resourcePermissionVal.allowedFields;
    if (req.rules) {
      const evalExpressionContextData = {};
      const contextDataList = req.rulesContext;
      for (const contextData of contextDataList) {
        for (const [ruleKey, expression] of Object.entries(contextData)) {
          evalExpressionContextData[ruleKey] = utils.evalExprAndReturnVal(expression, { user: req.user });
        }
      }
      const isAllowed = utils.evalExprArr(req.rules, evalExpressionContextData);
      if (!isAllowed) {
        return res
          .status(UNAUTHORIZED)
          .send(
            Fail({ code: AUTHORIZATION_FAILED.code, status: AUTHORIZATION_FAILED.status, description: 'You are not eligible to access the resource' })
          );
      }
    }
    next();
  };
