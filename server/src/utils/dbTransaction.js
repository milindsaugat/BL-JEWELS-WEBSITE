import mongoose from 'mongoose';

const isReplicaSetError = (err) => {
  const msg = String(err?.message || '');
  return (
    err?.code === 20 ||
    err?.codeName === 'IllegalOperation' ||
    msg.includes('Transaction numbers are only allowed on a replica set member or mongos')
  );
};

/**
 * Runs `work(session)` inside a MongoDB transaction when running on a replica set / Atlas,
 * and cleanly falls back to sequential execution without a session on standalone nodes.
 */
export async function runWithOptionalTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    try {
      await session.withTransaction(async () => {
        result = await work(session);
      });
      return result;
    } catch (err) {
      if (isReplicaSetError(err)) {
        return await work(null);
      }
      throw err;
    }
  } finally {
    await session.endSession();
  }
}
