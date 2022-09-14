const { Op } = require('sequelize');
const { define } = require('src/containerHelper');

module.exports = define(
  'affiliateService',
  ({ referralRepository, affiliateRepository, utils, CustomError, constants: { RUNTIME_ERROR }, config }) => {
    /** Start Utils */

    const sanitizeName = (affiliate) => affiliate.toLowerCase().replace(/[^a-zA-Z0-9]/g, '');
    const getNewReferralCode = (affiliateName) => {
      affiliateName = sanitizeName(affiliateName);
      if (!affiliateName) {
        throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Could not create new referral code');
      }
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
      const { affiliate, limit } = data;
      const [affiliateResult] = await affiliateRepository.findOrCreate({ affiliate }, { affiliate });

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
      throw new CustomError(RUNTIME_ERROR.code, RUNTIME_ERROR.status, 'Could not create new referral code');
    };

    /**
     * List all affiliates with Referral codes
     */
    const listAllAffiliates = async () => {
      const affiliateResult = await affiliateRepository.findAllAffiliatesIncludingReferrals();
      const result = [];
      for (let affiliateObj of affiliateResult) {
        affiliateObj = affiliateObj.get({ plain: true });
        console.log({ affiliateObj });
        affiliateObj.referrals = affiliateObj.referrals.map((eachReferral) => ({
          ...eachReferral,
          referralLink: getReferralLink(eachReferral.referralCode),
        }));

        result.push(affiliateObj);
      }

      return result;
    };

    /** Get Affiliate Stats by Referral Code */
    const getAffiliateStats = async (data) => {
      const { affiliate } = data;
      const affiliateQueryResult = await affiliateRepository.findAffiliateAndStats({ affiliate });
      const result = [];
      for (const eachAffiliateResult of affiliateQueryResult) {
        const { referrals } = eachAffiliateResult.get({ plain: true });
        referrals.forEach(({ referral_users: users, referralCode, ...others }) => {
          result.push({
            ...others,
            referralCode,
            referralLink: getReferralLink(referralCode),
            signupCount: users.length,
            users: users.map(({ user }) => ({ ...user })),
          });
        });
      }
      return result;
    };

    return {
      listAllAffiliates,
      createAffiliateLink,
      getAffiliateStats,
    };
  }
);
