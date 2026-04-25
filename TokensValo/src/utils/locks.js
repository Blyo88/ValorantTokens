const { Prisma } = require("@prisma/client");

async function lockWallet(tx, userId) {
  const rows = await tx.$queryRaw`
    SELECT "id"
    FROM "wallets"
    WHERE "user_id" = ${userId}::uuid
    FOR UPDATE
  `;

  return rows.length > 0;
}

async function lockWallets(tx, userIds) {
  const orderedIds = [...new Set(userIds)].sort();

  if (orderedIds.length === 0) {
    return [];
  }

  const ids = orderedIds.map((id) => Prisma.sql`CAST(${id} AS uuid)`);

  const rows = await tx.$queryRaw(Prisma.sql`
    SELECT "id", "user_id"
    FROM "wallets"
    WHERE "user_id" IN (${Prisma.join(ids)})
    ORDER BY "user_id"
    FOR UPDATE
  `);

  return rows;
}

async function lockMatch(tx, matchId) {
  const rows = await tx.$queryRaw`
    SELECT "id"
    FROM "matches"
    WHERE "id" = ${matchId}::uuid
    FOR UPDATE
  `;

  return rows.length > 0;
}

module.exports = { lockMatch, lockWallet, lockWallets };
