module.exports = {
  updateRole: {
    "loggedInUserId != userId && currentRole == 'ADMIN' && newRole == 'MODERATOR'": true,
    "currentRole == 'MODERATOR' && newRole == 'ADMIN'": true,
  },
};
