const { define } = require('src/containerHelper');
const { Op } = require('sequelize');

module.exports = define(
  'userOrganisationService',
  ({
    userNotificationService,
    userOrganisationRepository,
    organisationService,
    userAccountOrgUtilService,
    logger,
    transactionDecorator: { transaction },
    constants: { notifications, ORGANISATION_STATUS, USER_ROLES, RUNTIME_ERROR, ROLE_NOT_FOUND, WHITELISTING_FLAGS, events },
    CustomError,
    roleManagementService,
    userService,
    container,
    eventService,
  }) => {
    const findAllOrganisationsByUserId = async (userId, { status }) => {
      const transformedOrgDetails = [];
      const orgDetails = await userOrganisationRepository.findNonPendingOrgInvitationByUserId(userId, { status });
      for (let orgDetail of orgDetails) {
        orgDetail = orgDetail.get({ plain: true });
        transformedOrgDetails.push({
          name: orgDetail.organisation.name,
          role: orgDetail.role_master.role,
          id: orgDetail.id,
          logo: orgDetail.organisation.logo,
          status: orgDetail.status,
          organisationId: orgDetail.organisationId,
          slug: orgDetail.organisation.slug,
          createdBy: orgDetail.created_by_user.name,
          userId: orgDetail.userId,
        });
      }
      return transformedOrgDetails;
    };

    const bulkCreate = async (data) => {
      try {
        const adminRole = await roleManagementService.getRoleByRoleName(USER_ROLES.ADMIN);
        const organisationResp = [];
        const { organisations, userId } = data;
        const [organisationArr, orgNames, userOrganisationArr] = [[], [], []];
        const [organisationMap, userOrgMap] = [new Map(), new Map()];
        const alreadyCreatedUserOrg = await findAllOrganisationsByUserId(userId);
        for (const organisation of organisations) {
          orgNames.push(organisation.name);
          organisationMap.set(organisation.name, { name: organisation.name });
        }
        const alreadyCreatedOrg = await organisationService.findAllOrgByName(orgNames);
        for (let org of alreadyCreatedOrg) {
          org = org.get({ plain: true });
          organisationMap.has(org.name) && organisationMap.delete(org.name);
        }
        for (const organisation of organisationMap.values()) {
          organisationArr.push(organisation);
        }
        for (const userOrg of alreadyCreatedUserOrg) {
          userOrgMap.set(`${userOrg.userId}#${userOrg.orgId}`, { userId, organisationId: userOrg.id, name: userOrg.name });
        }
        const userOrganisations = await transaction(async () => {
          const organisationInstances = await organisationService.bulkCreateOrganization(organisationArr);
          for (const organisationInstance of organisationInstances) {
            userOrgMap.set(`${userId}#${organisationInstance.id}`, {
              userId,
              organisationId: organisationInstance.id,
              name: organisationInstance.name,
            });
          }
          for (const userOrg of alreadyCreatedUserOrg) {
            if (userOrgMap.has(`${userOrg.userId}#${userOrg.organisationId}`)) {
              userOrgMap.delete(`${userOrg.userId}#${userOrg.organisationId}`);
              organisationResp.push({ organisationId: userOrg.organisationId, name: userOrg.name });
            }
          }
          for (const userOrg of userOrgMap.values()) {
            userOrganisationArr.push({
              userId: userOrg.userId,
              organisationId: userOrg.organisationId,
              name: userOrg.name,
              roleId: adminRole?.id,
              status: ORGANISATION_STATUS.CREATED,
            });
            organisationResp.push({ organisationId: userOrg.organisationId, name: userOrg.name });
          }
          await userOrganisationRepository.bulkCreate(userOrganisationArr);
          return organisationResp;
        })();
        return userOrganisations;
      } catch (error) {
        logger.error(`Error while creating bulk organisations`, error);
        throw error;
      }
    };

    const bulkCreateUserOrganisation = (userOrganisation) => userOrganisationRepository.bulkCreate(userOrganisation);
    const bulkUpdateUserOrganisation = (userOrganisation, attributes) =>
      userOrganisationRepository.bulkUpdateAttributes(userOrganisation, attributes);

    const findRoleByUserIdOrgId = async (userId, organisationId) => {
      let userOrg = await userOrganisationRepository.findRoleByUserIdOrgId(userId, organisationId);
      if (!userOrg) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'User Org not found');
      }
      userOrg = userOrg.get({ plain: true });
      return { roleId: userOrg.role_id, roleName: userOrg.role_master.role };
    };

    const findUserOrganisationByOrgId = (organisationId) => userOrganisationRepository.findAllBy(['id', 'status', 'userId'], { organisationId });

    const acceptOrRejectInvitation = async (userId, organisationSlug, action) => {
      const org = await organisationService.findOrgBySlug(organisationSlug);
      if (!org) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Org not found organisationSlug : ${organisationSlug}`);
      }
      const organisationId = org.id;
      let userOrg = await userOrganisationRepository.findBy(['id', 'status'], { userId, organisationId });
      if (!userOrg) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'User Org not found');
      }
      userOrg = userOrg.get({ plain: true });
      if ((action === 'ACCEPT' && userOrg.status === 'CREATED') || (action === 'REJECT' && userOrg.status === 'REJECTED')) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `${action} Invitation is already taken for the organisation`);
      }
      let status = '';
      status = action;
      if (action === 'ACCEPT') status = 'CREATED';
      else if (action === 'REJECT') status = 'REJECTED';
      await userOrganisationRepository.update({ status }, organisationId, userId);
    };

    const createUserOrganisation = async (data) => {
      const { id: roleId } = await roleManagementService.getRoleByRoleName(data.role.role);
      const { organisationId, userId, status } = data;
      const userOrgCreated = await userOrganisationRepository.create({ organisationId, userId, roleId, status });
      return { organisationId, userId, ...userOrgCreated.get({ plain: true }) };
    };

    const sendInvitation = async (data) => {
      const { organisationId, userIds } = data;
      // TODO: Include pending status Kamlesh
      const bulkSendInviteArr = userIds.map((userId) => ({ organisationId, userId, status: ORGANISATION_STATUS.INVITED }));
      await userOrganisationRepository.bulkUpdate(bulkSendInviteArr);
    };

    const findUserOrgByUserIdOrgId = (userId, organisationId) =>
      userOrganisationRepository.findBy(['id', 'isActive', 'status'], { userId, organisationId, isActive: true });

    const findUserOrgByUserIdOrgSlug = async (userId, slug) => {
      const userOrg = await userOrganisationRepository.findOrgByUserIdOrgSlug(userId, slug);
      if (userOrg && userOrg.status && userOrg.status.toUpperCase() === 'CREATED') {
        return true;
      }
      return false;
    };

    const getUserOrgDetails = async (data) => {
      const { organisationSlug, user } = data;
      let organisation = await organisationService.findOrgBySlug(organisationSlug);
      if (!organisation) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Organization Slug not found');
      }
      organisation = organisation.get({ plain: true });
      const organisationId = organisation?.id;
      const roleDetail = await findRoleByUserIdOrgId(user.id, organisationId);
      let organisationDetail = await organisationService.findOrganizationByOrganizationId(organisationId);
      const userOrgCount = await userOrganisationRepository.findCount({ organisationId, status: ORGANISATION_STATUS.CREATED });
      if (!organisationDetail) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `organisationDetail detail not found with organisation Id ${organisationId}`);
      }
      organisationDetail = organisationDetail.get({ plain: true });
      organisationDetail.memberCount = userOrgCount;
      return { organisationDetail, roleDetail };
    };

    const findOrCreateUserOrganisation = async (data) => {
      const { organisationId, userId, role, status } = data;
      let userOrg = await userOrganisationRepository.findBy(['id', 'isActive'], { userId, organisationId });
      if (!userOrg) {
        userOrg = await createUserOrganisation({ userId, organisationId, role, status });
      } else {
        userOrg = userOrg.get({ plain: true });
      }
      await userOrganisationRepository.update({ isActive: true, role: role.id }, organisationId, userId);
      return userOrg;
    };

    const deactiveUserOrg = async (userId, organisationId) => {
      const userOrg = await userOrganisationRepository.findBy(['id'], { userId, organisationId });
      await userOrganisationRepository.update({ isActive: false, role: USER_ROLES.MODERATOR }, organisationId, userId);
      return userOrg.get({ plain: true });
    };

    const createUserAndOrganisation = async (data) => {
      const { organisationName, userId, walletAddress } = data;
      const { whitelistService } = container.cradle;
      await whitelistService.getWhitelistedUserByWalletAddress(walletAddress, WHITELISTING_FLAGS.CREATE_ORGANISATION);
      const { id: roleId } = await roleManagementService.getRoleByRoleName(USER_ROLES.ADMIN);
      const organisationCreated = await organisationService.createOrganization({ name: organisationName });
      await userOrganisationRepository.create({ organisationId: organisationCreated.id, userId, roleId, status: ORGANISATION_STATUS.CREATED });
      const notificationBody = {
        payload: data,
        user: { id: userId },
        organisation: {},
        transaction: {},
        account: {},
        notificationType: notifications.NOTIFICATION_TYPES.SLACK,
      };
      await eventService.publishAppEvent(events.NOTIFICATION.USER.NEW_ORG_CREATED, notificationBody);
      return { organisationId: organisationCreated.id, name: organisationName, slug: organisationCreated.slug };
    };

    // Method to create user as well as it's mapping with logged in user's organisation Id
    const createUserWithUserOrganisation = async (data) => {
      let userId;
      const { organisationId, inviteAgain } = data;
      try {
        const { walletAddress } = data;
        const user = await userService.findUserByWalletAddress(walletAddress);
        if (user) {
          userId = user.id;
          const userOrg = await findUserOrgByUserIdOrgId(userId, organisationId);
          if (userOrg) {
            if (userOrg.status.toUpperCase() === ORGANISATION_STATUS.REJECTED && inviteAgain) {
              await userOrganisationRepository.update({ status: ORGANISATION_STATUS.INVITED }, organisationId, userId);
              return { organisationId, userId, ...userOrg };
            }
            throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'User already created in the organisation');
          }
        } else {
          const { id } = await userService.createUserWithoutVerification(data);
          userId = id;
        }
      } catch (error) {
        const message = error.data || error.message;
        const errMessage = message || 'Something went wrong while creating user';
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, errMessage);
      }
      const role = await roleManagementService.getRoleByRoleName(data.role);
      if (!role) {
        throw new CustomError(ROLE_NOT_FOUND.code, ROLE_NOT_FOUND.status, `No role found with the requested ${data.role}`);
      }
      try {
        const userOrgCreated = await findOrCreateUserOrganisation({ userId, organisationId, role, status: ORGANISATION_STATUS.INVITED });
        // eslint-disable-next-line consistent-return
        return { organisationId, userId, ...userOrgCreated };
      } catch (err) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Some thing went wrong while creating organisation for user ${userId}`);
      }
    };

    const deactivateUserOrgMapping = async (data) => {
      const { userId, loggedInUser } = data;
      const {
        organisation: { id: organisationId },
      } = loggedInUser;
      if (userId === loggedInUser.id) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'You cant delete your self');
      }
      const signersList = await userAccountOrgUtilService.getSignersByUserIdOrgId({ userId, organisationId });
      if (signersList.length) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, `Signers are not allowed to be deleted`);
      }
      const userOrg = await userOrganisationRepository.findBy(['id'], { userId, organisationId });
      await userOrganisationRepository.update({ isActive: false, status: ORGANISATION_STATUS.INVITED }, organisationId, userId);
      return userOrg.get({ plain: true });
    };

    const findAllUserOrgByUserId = async (userId) => userOrganisationRepository.findAllBy(['id', 'status'], { userId });

    const findUserOrgsByUserIdOrgId = async (searchParams) => userOrganisationRepository.findAllBy(['userId', 'status'], searchParams);

    return {
      bulkCreate,
      bulkCreateUserOrganisation,
      bulkUpdateUserOrganisation,
      findRoleByUserIdOrgId,
      findAllOrganisationsByUserId,
      acceptOrRejectInvitation,
      createUserOrganisation,
      findUserOrganisationByOrgId,
      sendInvitation,
      findUserOrgByUserIdOrgId,
      getUserOrgDetails,
      findUserOrgByUserIdOrgSlug,
      findOrCreateUserOrganisation,
      createUserAndOrganisation,
      deactiveUserOrg,
      createUserWithUserOrganisation,
      deactivateUserOrgMapping,
      findUserOrgsByUserIdOrgId,
      findAllUserOrgByUserId,
    };
  }
);
