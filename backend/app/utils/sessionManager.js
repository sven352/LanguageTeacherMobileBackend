import Session from "../models/Session.js";

const createSession = async (user) => {
    const session = new Session({
        user,
    });
    await session.save();
    return session._id;
}

const retrieveSession = async (sessionId) => {
    const session = await Session.findById(sessionId);
    return session ? { user: session.user } : null;
}

export { createSession, retrieveSession };