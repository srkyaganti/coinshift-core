const { define } = require('src/containerHelper');

module.exports = define('labelsService', ({ labelsRepository, logger }) => {
  const _fields = [
    'id',
    'entityId',
    'name',
    'description',
    'colorCode',
    'isActive',
    'createdBy',
    'createdAt',
    'updatedBy',
    'updatedAt',
  ];

  const _generateEntityId = ({ organizationId, accountId }) => {
    if (!accountId) {
      return `ORGANIZATION#${organizationId}`;
    } else {
      return `ORGANIZATION#${organizationId}#ACCOUNT#${accountId}`;
    }
  };

  const _generateOrganizationAccountFromEntityId = (entityId) => {
    const splits = entityId.split('#');
    if (splits.length === 2) {
      return {
        organizationId: splits[1],
        accountId: undefined,
      };
    } else {
      return {
        organizationId: splits[1],
        accountId: splits[3],
      };
    }
  };

  const _transformLabelToExternalPayload = (label) => {
    const { organizationId, accountId } =
      _generateOrganizationAccountFromEntityId(label.entityId);
    delete label.entityId;
    return {
      ...label,
      organizationId,
      accountId,
    };
  };

  const create = async (items) => {
    //TODO: Add createdBy, updatedBy
    const data = items.map((item) => {
      const { organizationId, accountId, name, description, colorCode } = item;
      return {
        entityId: _generateEntityId({ organizationId, accountId }),
        name,
        description,
        colorCode,
        isActive: true,
      };
    });

    await labelsRepository.create(data);
  };

  const update = async (items) => {
    //TODO: Add updatedBy
    const data = items.map((item) => {
      const {
        id,
        organizationId,
        accountId,
        name,
        description,
        colorCode,
        isActive,
      } = item;
      return {
        entityId: _generateEntityId({ organizationId, accountId }),
        name,
        description,
        colorCode,
        isActive,
      };
    });

    await labelsRepository.update(data, id);
  };

  const get = async ({ organizationId, accountId, limit, offset }) => {
    const entityId = _generateEntityId({ organizationId, accountId });
    const labels = labelsRepository.findAllBy(
      _fields,
      { entityId, isActive: true },
      limit,
      offset
    );
    return labels.map((label) => _transformLabelToExternalPayload(label));
  };

  const getById = async ({ id }) => {
    const label = labelsRepository.findBy(_fields, { id, isActive: true });
    return _transformLabelToExternalPayload(label);
  };

  return {
    create,
    update,
    get,
    getById,
  };
});
