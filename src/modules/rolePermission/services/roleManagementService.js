const { define } = require('src/containerHelper');

module.exports = define(
  'roleManagementService',
  ({ roleMasterRepository, transactionDecorator: { transaction }, resourceActionRepository, roleResourceActionRepository, resourceRepository }) => {
    const addRole = (data) => roleMasterRepository.create(data);

    const getAllRoles = () => roleMasterRepository.findAllBy(['id', 'role', 'isActive', 'createdBy', 'updatedBy', 'createdAt', 'updatedAt'], {});

    const getRoleByRoleName = async (roleName) => roleMasterRepository.findBy(['id', 'role'], { role: roleName, isActive: 1 });

    const addResources = async (data) => {
      for (const resource of data) {
        await transaction(async () => {
          const resourceInstance = await resourceRepository.findOrCreate({ resourceName: resource.resourceName });
          const resourceId = resourceInstance?.[0]?.id;
          if (resourceId) {
            for (const resourceAction of resource.resourceActions) {
              await resourceActionRepository.findOrCreate(
                { resourceId, actionName: resourceAction.actionName, actionType: resourceAction.actionType },
                {
                  resourceId,
                  actionName: resourceAction.actionName,
                  actionType: resourceAction.actionType,
                  allowedFields: resourceAction.allowedFields,
                }
              );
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

    const assignResourceToRole = async (data) => {
      const { roleId, resources } = data;
      const roleResources = [];
      for (const resource of resources) {
        roleResources.push({ roleId, resourceActionId: resource });
      }
      await roleResourceActionRepository.bulkCreate(roleResources);
    };

    const getAllResourcesOfGivenRole = async (roleId) => {
      const formatResp = new Map();
      const result = await roleResourceActionRepository.findAllResourceByRoleId(roleId);
      for (const role of result) {
        formatResp.set(`${role.resource_action.resource.resourceName}_${role.resource_action.actionName}`, {
          actionId: role.resource_action.id,
          resource: role.resource_action.resource.resourceName,
          resourceId: role.resource_action.resourceId,
          actionName: role.resource_action.actionName,
          actionType: role.resource_action.actionType,
          allowedFields: role.resource_action.allowedFields,
        });
      }
      return formatResp;
    };

    return {
      addRole,
      getAllRoles,
      getRoleByRoleName,
      addResources,
      assignResourceToRole,
      getResources,
      getAllResourcesOfGivenRole,
    };
  }
);
