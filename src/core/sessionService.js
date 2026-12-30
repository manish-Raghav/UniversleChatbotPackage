
export function createSessionService({ Session }) {
  if (!Session) {
    throw new Error("Session model is required.");
  }

  async function createSession({
    sessionId,
    language = "en",
    customerContext = {}
  }) {
    return Session.create({
      sessionId,
      language,
      customerContext
    });
  }

  async function getSession({ sessionId }) {
    return Session.findOne({ sessionId });
  }

  async function getOrCreateSession({
    sessionId,
    language = "en",
    customerContext = {}
  }) {
    let session = await getSession({ sessionId });

    if (!session) {
      session = await createSession({
        sessionId,
        language,
        customerContext
      });
    }

    return session;
  }

  async function addMessage({
    sessionId,
    role,
    content
  }) {
    return Session.findOneAndUpdate(
      { sessionId },
      {
        $push: {
          messages: { role, content }
        }
      },
      { returnDocument: "after" }
    );
  }

  async function updateSession({
    sessionId,
    updates = {}
  }) {
    return Session.findOneAndUpdate(
      { sessionId },
      { $set: updates },
      { returnDocument: "after" }
    );
  }

  async function deleteSession({ sessionId }) {
    return Session.findOneAndDelete({ sessionId });
  }

  return {
    createSession,
    getSession,
    getOrCreateSession,
    addMessage,
    updateSession,
    deleteSession
  };
}
