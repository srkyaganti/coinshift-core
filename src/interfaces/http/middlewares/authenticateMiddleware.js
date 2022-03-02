/* eslint-disable */
const { UNAUTHORIZED } = require('http-status');
const { isNil } = require('ramda');

module.exports =
  ({
    config,
    constants: { AUTHENTICATION_FAILED, ENTITY_NOT_FOUND, HEADER_NOT_FOUND },
    jwt,
    userOrganisationService,
    userService,
    response: { Fail },
    logger,
    cls,
  }) =>
  async (req, res, next) => {
    let bearerTokenHeader = req.headers.authorization;
    if (!bearerTokenHeader) {
      return res
        .status(UNAUTHORIZED)
        .send(Fail({ code: AUTHENTICATION_FAILED.code, status: AUTHENTICATION_FAILED.status, description: 'Please pass authorization header' }));
    }
    const bearer = bearerTokenHeader.split(' ');
    const bearerToken = bearer[1];
    let payload;
    try {
      req.organisationSlug = req.headers['organisation-slug'];
      if (!isNil(req.resource.applicationHeaders)) {
        if (req.resource.applicationHeaders) {
          return res.status(HEADER_NOT_FOUND.status).send(
            Fail({
              code: HEADER_NOT_FOUND.code,
              status: HEADER_NOT_FOUND.status,
              description: 'Please pass organisation slug in header',
            })
          );
        }
      }
      const organisationSlug = req.organisationSlug;
      payload = jwt.verify(bearerToken, config.secretKey);
      let id = payload?.id;
      let user = await userService.findUserByUserId(id);
      if (!user) {
        return res.status(ENTITY_NOT_FOUND.status).send(Fail({ code: ENTITY_NOT_FOUND.code, status: ENTITY_NOT_FOUND.status }));
      }
      if (organisationSlug) {
        user = { ...user, id };
        const { organisationDetail, roleDetail } = await userOrganisationService.getUserOrgDetails({ organisationSlug: req.organisationSlug, user });
        req.user = { id: payload.id, ...user, organisation: organisationDetail, role: roleDetail };
      } else {
        req.user = { id: payload.id, ...user };
      }
      next();
    } catch (error) {
      return res
        .status(UNAUTHORIZED)
        .send(Fail({ code: AUTHENTICATION_FAILED.code, status: AUTHENTICATION_FAILED.status, description: error.message }));
    }
  };
