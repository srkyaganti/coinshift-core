/* eslint-disable consistent-return */
const { UNAUTHORIZED } = require('http-status');

module.exports =
  ({ roleManagementService, constants: { AUTHENTICATION_FAILED }, response: { Fail }, utils, userOrganizationService }) =>
  async (req, res, next) => {
    const organizationId = req.headers['x-organization-id'];
    if (!organizationId) {
      return res.status(UNAUTHORIZED).send(
        Fail({
          code: AUTHENTICATION_FAILED.code,
          status: AUTHENTICATION_FAILED.status,
          description: 'Please pass organization id in headers',
        })
      );
    }
    const userId = req.user.id;
    // get role
    const { roleId, roleName } = await userOrganizationService.findRoleByUserIdOrgId(userId, organizationId);
    const resourcePermissions = await roleManagementService.getPermissionByRoleId(roleId);
    const permissions = resourcePermissions[req.action];
    if (!permissions) {
      return res.status(UNAUTHORIZED).send(
        Fail({
          code: AUTHENTICATION_FAILED.code,
          status: AUTHENTICATION_FAILED.status,
          description: 'You are not allowed to access the resource',
        })
      );
    }
    if (!resourcePermissions[req.tag][utils.getPermissionNameByRequestType(req.method)]) {
      return res.status(UNAUTHORIZED).send(
        Fail({
          code: AUTHENTICATION_FAILED.code,
          status: AUTHENTICATION_FAILED.status,
          description: 'You dont have rights to access the resource',
        })
      );
    }
    req.user.organizationId = organizationId;
    req.user.roleName = roleName;
    next();
  };
