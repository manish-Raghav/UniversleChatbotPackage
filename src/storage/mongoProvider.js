
import mongoose from "mongoose";

export function createMongoProvider({ uri }) {
  if (!uri || typeof uri !== "string" || !uri.trim()) {
    throw new Error("A valid MongoDB URI is required.");
  }

  const connection = mongoose.connection;

  async function connect() {
    try {
      if (connection.readyState === 1) {
        return connection;
      }

      if (connection.readyState === 2) {
        await connection.asPromise();
        return connection;
      }

      await mongoose.connect(uri);
      return connection;
    } catch (error) {
      throw new Error(
        `MongoDB connection failed: ${error.message}`,
        { cause: error }
      );
    }
  }

  async function disconnect() {
    if (connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }

  function getStatus() {
    return {
      connected: connection.readyState === 1
    };
  }

  return {
    connection,
    connect,
    disconnect,
    getStatus
  };
}
