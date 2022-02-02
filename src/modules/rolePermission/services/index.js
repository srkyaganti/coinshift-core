const { define } = require('src/containerHelper');

module.exports = define('roleManagementService', ({ roleMasterRepository, roleResourcePermissionRepository, cache, constants: { cacheKeys } }) => {
  const addRole = (data) => roleMasterRepository.create(data);

  const addPermissions = (data) => roleResourcePermissionRepository.create(data);

  const getPermissionByRoleId = async (roleId) => {
    const permissionCache = await cache.get(cacheKeys.permissions(roleId));
    if (!permissionCache) {
      const permissionsMap = {};
      const permissionsObj = await roleResourcePermissionRepository.findAllBy(['resource', 'permissions'], { roleId });
      permissionsObj.forEach((permission) => {
        permissionsMap[permission.resource] = permission.permissions;
      });
      cache.set(cacheKeys.permissions(roleId), JSON.stringify(permissionsMap));
      return permissionsMap;
    }
    return JSON.parse(permissionCache);
  };

  const getRoleByRoleName = async (roleName) => roleMasterRepository.findBy(['id'], { role: roleName, isActive: 1 });

  return {
    addRole,
    addPermissions,
    getPermissionByRoleId,
    getRoleByRoleName,
  };
});
