import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema({
    user: { 
        _id: String,
        username: String,
        email: String,
        emailVerified: Boolean,
        roles: String,
        provider: String,
        accessToken: String,
    },
    createdAt: { type: Date, default: Date.now, expires: 3600 }
});

const Session = mongoose.model('Session', sessionSchema);

const preLoginSessionSchema = new mongoose.Schema({
    preLoginToken: String,
    createdAt: {type: Date, default: Date.now(), expires: 3600}
})
const Presession = mongoose.model("Presession", preLoginSessionSchema)


export default {Session, Presession}