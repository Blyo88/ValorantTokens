function presentUser(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    kycStatus: user.kycStatus,
    createdAt: user.createdAt
  };
}

module.exports = { presentUser };
