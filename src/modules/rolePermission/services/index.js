const { define } = require('src/containerHelper');

module.exports = define(
  'roleManagementService',
  ({
    roleMasterRepository,
    transactionDecorator: { transaction },
    resourceActionRepository,
    roleResourceRepository,
    resourceRepository,
    cache,
    constants: { cacheKeys },
  }) => {
    const addRole = (data) => roleMasterRepository.create(data);

    const getAllRoles = () => roleMasterRepository.findAllBy(['id', 'role', 'isActive'], {});

    const getRoleByRoleName = async (roleName) => roleMasterRepository.findBy(['id'], { role: roleName, isActive: 1 });

    const addResources = async (data) => {
      for (const resource of data) {
        await transaction(async () => {
          const resourceInstance = await resourceRepository.findOrCreate({ resourceName: resource.resourceName });
          const resourceId = resourceInstance?.[0]?.id;
          if (resourceId) {
            for (const resourceAction of resource.resourceActions) {
              await resourceActionRepository.findOrCreate({
                resourceId,
                actionName: resourceAction.actionName,
                actionType: resourceAction.actionType,
              });
            }
          }
        })();
      }
    };

    const getResources = async () => {
      const resourceActionMap = new Map();
      const resourceActions = await resourceRepository.findAllBy(['id', 'resourceName', 'isActive'], {});
      for (const resourceAction of resourceActions) {
        const action = {
          id: resourceAction.resource_action.id,
          actionName: resourceAction.resource_action.actionName,
          actionType: resourceAction.resource_action.actionType,
          isActive: resourceAction.resource_action.isActive,
        };
        if (!resourceActionMap.has(resourceAction.id)) {
          resourceActionMap.set(resourceAction.id, {
            id: resourceAction.id,
            resourceName: resourceAction.resourceName,
            isActive: resourceAction.isActive,
            actions: [action],
          });
        } else {
          resourceActionMap.get(resourceAction.id).actions.push(action);
        }
      }
      return Array.from(resourceActionMap.values());
    };

    const addResourceAction = async (data) => {
      const { roleId, resources } = data;
      const roleResources = [];
      resources.forEach((resourceId) => {
        roleResources.push({
          roleId,
          resourceId,
        });
      });
      await roleResourceRepository.bulkCreate(resources);
    };

    return {
      addRole,
      getAllRoles,
      getRoleByRoleName,
      addResources,
      addResourceAction,
      getResources,
    };
  }
);
