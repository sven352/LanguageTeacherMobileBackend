import sessionManager from "../models/Session.js";

const createSession = async (user) => {
    const session = new sessionManager.Session({
        user,
    });
    await session.save();
    return session._id;
}

const retrieveSession = async (sessionId) => {
    const session = await sessionManager.Session.findById(sessionId);
    return session ? { user: session.user } : null;
}

const createPresession = async (token) => {
    const session = await sessionManager.Presession.create({
        preLoginToken: token,
    });
    // await session.save();
    return session._id;
}

const retrievePresession = async (token) => {
    const session = await sessionManager.Presession.findOne({preLoginToken: token});
    return session ? { session } : null;
}

export { createSession, retrieveSession, createPresession, retrievePresession };