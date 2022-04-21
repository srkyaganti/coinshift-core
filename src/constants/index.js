const errorCodes = require('./errorCodes');
const { networkTypes, networkIds, nativeTokens, ZERO_ADDRESS } = require('./supportedNetworks');
const environments = require('./environments');
const cacheKeys = require('./cacheKeys');
const httpUrls = require('./httpUrls');
const events = require('./events');
const sequelizeSearch = require('./sequelizeSearch');
const gnosisApis = require('./gnosisApis');
const gnosis = require('./gnosis');
const notifications = require('./notifications');

const BUCKET_LIST = {
  snapshot: 'coinshift-snapshot',
};

const ORGANISATION_STATUS = {
  CREATED: 'CREATED',
  ACCEPTED: 'ACCEPTED',
  REJECTED: 'REJECTED',
  INVITED: 'INVITED',
  PENDING: 'PENDING',
};

const TAG_TYPES = {
  CONTACT: 'CONTACT',
  TRANSACTION: 'TRANSACTION',
};

const ACCOUNT = {
  NAME: 'Gnosis Safe',
};

const USER_ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  ADMIN: 'ADMIN',
  MODERATOR: 'MODERATOR',
  MEMBER: 'MEMBER',
};

const CACHE_EXPIRY = {
  USER: 1000 * 60 * 60 * 23, // 23 hours
  TOKEN: 1000 * 60 * 60 * 2, // 2 hours
  SAFE_BLOCKCHAIN: 1000 * 60 * 5, // 10 minutes
  SAFE_BALANCE: 1000 * 60 * 2, // 10 minutes
  TOKEN_PRICE: 1000 * 60 * 60 * 10, // 23 hours
};

const TOKEN_EXPIRY = {
  VERIFICATION: 60 * 10, // 10 minutes for now, later change it to 5 minutes
  USER: 60 * 60 * 24, // 24 hours for token expiry
};

const TRANSACTION = {
  DIRECTION: {
    INCOMING: 'INCOMING',
    OUTGOING: 'OUTGOING',
  },
  ORIGIN: {
    GNOSIS_API: 'GNOSIS_API',
    MULTISAFE_CORE: 'MULTISAFE_CORE',
    COINSHIFT_CORE: 'COINSHIFT_CORE',
  },
  EXECUTION_PLATFORM: {
    GNOSIS: 'GNOSIS',
    'GNOSIS_V1.3.0': 'GNOSIS_V1.3.0',
  },
  EXECUTION_STATUS: {
    PROPOSAL: 'PROPOSAL',
    CREATED: 'CREATED',
    SUBMITTED: 'SUBMITTED',
    SUCCESSFUL: 'SUCCESSFUL',
    FAILED: 'FAILED',
    NOT_EXECUTABLE: 'NOT_EXECUTABLE',
    DISCARD: 'DISCARD',
  },
  USER_ACTION_STATUS: {
    APPROVE: 'APPROVE',
    REJECT: 'REJECT',
    APPROVE_EXECUTE: 'APPROVE_EXECUTE',
    REJECT_EXECUTE: 'REJECT_EXECUTE',
    PENDING: 'PENDING',
    PROPOSAL_APPROVE: 'PROPOSAL_APPROVE',
    PROPOSAL_DISCARD: 'PROPOSAL_DISCARD',
    PROPOSAL_PENDING: 'PROPOSAL_PENDING',
  },
  OPERATIONS: {
    TRANSFER: 'TRANSFER',
    ADD_OWNER: 'ADD_OWNER',
    ADD_OWNER_WITH_THRESHOLD: 'ADD_OWNER_WITH_THRESHOLD',
    REMOVE_OWNER: 'REMOVE_OWNER',
    REPLACE_OWNER: 'REPLACE_OWNER',
    CHANGE_THRESHOLD: 'CHANGE_THRESHOLD',
  },
  TRANSACTION_TYPES: {
    MASS_PAYOUT: 'MASS_PAYOUT',
    ADD_OWNER: 'ADD_OWNER',
    REMOVE_OWNER: 'REMOVE_OWNER',
    SWAP_OWNER: 'REMOVE_OWNER',
    CHANGE_THRESHOLD: 'CHANGE_THRESHOLD',
  },
};

const ELIGIBLE_OWNER_MANAGEMENT_OPERATIONS = [
  TRANSACTION.OPERATIONS.ADD_OWNER,
  TRANSACTION.OPERATIONS.ADD_OWNER_WITH_THRESHOLD,
  TRANSACTION.OPERATIONS.REMOVE_OWNER,
  TRANSACTION.OPERATIONS.REPLACE_OWNER,
  TRANSACTION.OPERATIONS.CHANGE_THRESHOLD,
];

const GAS_PREFERENCES = ['INSTANT', 'FAST', 'STANDARD'];

const NOTIFICATION_LIST = {
  CREATE_TRANSACTION: 'CREATE_TRANSACTION',
  CREATE_PROPOSAL: 'CREATE_PROPOSAL',
  APPROVE: 'TRANSACTION_APPROVE',
  REJECT: 'TRANSACTION_REJECT',
  APPROVE_EXECUTE: 'TRANSACTION_APPROVE_EXECUTE',
  REJECT_EXECUTE: 'TRANSACTION_REJECT_EXECUTE',
  IMPORT_SAFE: 'IMPORT_SAFE',
  CREATE_SAFE: 'CREATE_SAFE',
  ALL_SAFE_IMPORTED: 'ALL_SAFE_IMPORTED',
};

const TAG_STATUS_ENUM = {
  ACTIVE: { name: 'ACTIVE', value: 1 },
  ARCHIVE: { name: 'ARCHIVE', value: 0 },
};

module.exports = {
  ORGANISATION_STATUS,
  USER_ROLES,
  TOKEN_EXPIRY,
  CACHE_EXPIRY,
  ...errorCodes,
  sequelizeSearch,
  networkTypes,
  networkIds,
  nativeTokens,
  environments,
  URLS: httpUrls,
  cacheKeys,
  events,
  BUCKET_LIST,
  TRANSACTION,
  TAG_TYPES,
  gnosisApis,
  gnosis,
  ZERO_ADDRESS,
  notifications,
  ELIGIBLE_OWNER_MANAGEMENT_OPERATIONS,
  NOTIFICATION_LIST,
  TAG_STATUS_ENUM,
  GAS_PREFERENCES,
  ACCOUNT
};
