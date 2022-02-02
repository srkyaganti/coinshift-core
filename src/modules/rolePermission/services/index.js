const { define } = require('src/containerHelper');

module.exports = define('roleManagementService', ({ roleMasterRepository, roleResourcePermissionRepository, cache, constants: { cacheKeys } }) => {
  const addRole = (data) => roleMasterRepository.create(data);

  const addPermissions = (data) => roleResourcePermissionRepository.create(data);

  const getPermissionByRoleId = async (roleId) => {
    const permissionCache = await cache.get(cacheKeys.permissions(roleId));
    if (!permissionCache) {
      const permissions = await roleResourcePermissionRepository.findAllBy(roleId);
      return cache.set(cacheKeys.permissions(roleId), permissions);
    }
    return permissionCache;
  };

  return {
    addRole,
    addPermissions,
    getPermissionByRoleId,
  };
});
