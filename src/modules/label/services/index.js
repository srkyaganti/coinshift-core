const { define } = require('src/containerHelper');

module.exports = define('labelsService', ({ labelsRepository }) => {
  const _fields = ['id', 'entityId', 'name', 'description', 'colorCode', 'isActive', 'createdBy', 'createdAt', 'updatedBy', 'updatedAt'];

  const _generateEntityId = ({ organisationId, accountId }) => {
    if (!accountId) {
      return `ORGANISATION#${organisationId}`;
    }
    return `ORGANISATION#${organisationId}#ACCOUNT#${accountId}`;
  };

  const _generateOrganisationAccountFromEntityId = (entityId) => {
    const splits = entityId.split('#');
    if (splits.length === 2) {
      return {
        organisationId: splits[1],
        accountId: undefined,
      };
    }
    return {
      organisationId: splits[1],
      accountId: splits[3],
    };
  };

  const _transformLabelToExternalPayload = (label) => {
    const { organisationId, accountId } = _generateOrganisationAccountFromEntityId(label.entityId);
    delete label.entityId;
    return {
      ...label,
      organisationId,
      accountId,
    };
  };

  const create = async (items) => {
    // TODO: Add createdBy, updatedBy
    const data = items.map((item) => {
      const { organisationId, accountId, name, description, colorCode } = item;
      return {
        entityId: _generateEntityId({ organisationId, accountId }),
        name,
        description,
        colorCode,
        isActive: true,
      };
    });

    await labelsRepository.create(data);
  };

  const update = async (items) => {
    // TODO: Add updatedBy
    // const data = items.map((item) => {
    //   const { id, organisationId, accountId, name, description, colorCode, isActive } = item;
    //   return {
    //     entityId: _generateEntityId({ organisationId, accountId }),
    //     name,
    //     description,
    //     colorCode,
    //     isActive,
    //   };
    // });
    // await labelsRepository.update(data, id);
  };

  const get = async ({ organisationId, accountId, limit, offset }) => {
    const entityId = _generateEntityId({ organisationId, accountId });
    const labels = labelsRepository.findAllBy(_fields, { entityId, isActive: true }, limit, offset);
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
