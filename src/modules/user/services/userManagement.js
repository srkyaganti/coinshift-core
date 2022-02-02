const { define } = require('src/containerHelper');

module.exports = define('userManagementService', ({ userOrganizationRepository }) => {
  const _transformer = (userDetails) =>
    userDetails.map((userDetail) => ({
      role: userDetail.role,
      status: userDetail.status,
      walletAddress: userDetail.user.walletAddress,
      name: userDetail.user.name,
      email: userDetail.user.email,
    }));

  const getAllUsersByOrgId = async (data) => {
    const { organizationId } = data;
    const userDetails = await userOrganizationRepository.findAllUsersByOrgId(organizationId);
    return _transformer(userDetails);
  };

  return {
    getAllUsersByOrgId,
  };
});
