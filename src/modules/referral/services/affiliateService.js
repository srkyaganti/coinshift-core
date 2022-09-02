const { Op } = require('sequelize');
const { define } = require('src/containerHelper');

module.exports = define(
  'affiliateService',
  ({ referralRepository, affiliateRepository, utils, CustomError, constants: { RUNTIME_ERROR, INSUFFICIENT_DATA }, config }) => {
    /** Start Utils */
    const getNewReferralCode = (affiliateName) => {
      affiliateName = affiliateName.toLowerCase().replace(/[^a-zA-Z0-9]/g, '');
      return `${utils.createSlug(affiliateName)}-${utils.randomNumber()}`;
    };

    const _referralCodeExists = async ({ affiliateName, affiliateId }) => {
      let retry = 5;
      while (retry > 0) {
        const newReferralCode = getNewReferralCode(affiliateName);
        const referral = await referralRepository.findBy(['id'], {
          referral_code: {
            [Op.eq]: newReferralCode,
          },
          affiliate_id: affiliateId,
        });

        if (!referral) {
          return { exist: false, code: newReferralCode };
        }

        retry--;
      }

      return { exist: true, code: '' };
    };

    const getReferralLink = (referralCode) => `${config.referral.baseUrl}${referralCode}`;
    /** End Utils */

    /**
     * Create new affiliate link
     * @param {*} data
     */
    const createAffiliateLink = async (data) => {
      if (!data.affiliate) {
        throw new CustomError(INSUFFICIENT_DATA.code, INSUFFICIENT_DATA.status, 'Missing affiliate name');
      }

      const { affiliate, limit } = data;
      const [affiliateResult] = await affiliateRepository.findOrCreate(
        {
          affiliate: {
            [Op.eq]: affiliate,
          },
        },
        { affiliate: affiliate.toLowerCase() }
      );

      const { exist, code: newAssignedReferralCode } = await _referralCodeExists({
        affiliateName: affiliateResult.affiliate,
        affiliateId: affiliateResult.id,
      });

      if (!exist) {
        const referralObj = await referralRepository.create({
          referralCode: newAssignedReferralCode,
          signupLimit: limit,
          affiliateId: affiliateResult.id,
        });
        const ref = referralObj.get({ plain: true });
        ref.referralLink = getReferralLink(referralObj.referralCode);
        return ref;
      }
      throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Could not create new Referral Code');
    };

    /**
     * List all affiliates with Referral codes
     */
    const listAllAffiliates = async () => {
      const affiliateResult = await affiliateRepository.findAll();
      const referralCodes = await referralRepository.findAll(['referralCode', 'affiliateId', 'isActive']);

      const responseMap = new Map();

      affiliateResult.forEach(({ id, affiliate }) => {
        responseMap.set(id, { affiliate, referralCodes: [] });
      });

      for (const referralCodeInstance of referralCodes) {
        const { referralCode, isActive, affiliateId } = referralCodeInstance.get({ plain: true });
        const eachReferral = {
          referralCode,
          isActive,
          referralLink: getReferralLink(referralCode),
        };
        if (responseMap.has(affiliateId)) {
          responseMap.get(affiliateId).referralCodes.push(eachReferral);
        }
      }
      console.log({ responseMap });
      return Object.values(responseMap);
    };

    return {
      listAllAffiliates,
      createAffiliateLink,
    };
  }
);
