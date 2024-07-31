import passport from 'passport';
import GoogleStrategy from 'passport-google-oauth20';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

passport.use(new GoogleStrategy({
  callbackURL: `/auth/google/redirect`,  //same URI as registered in Google console portal
  clientID: process.env.GOOGLE_CLIENT_ID, //replace with copied value from Google console
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
},
  async (accessToken, refreshToken, profile, done) => {
    // Here, you could look up if this Google user is already in your database, by matching their Google ID
    // If not, you could create a new user in your database here
    const existingUser = await User.findOne({ 'email': profile.emails[0].value });
    if (existingUser) {
      return done(null, existingUser);
    }
    const newUser = await User.create({
      googleId: profile.id,
      username: profile.displayName,
      email: profile.emails[0].value
    });
    done(null, newUser);
  }
));

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser((id, done) => {
  User.findById(id)
    .then(user => {
      done(null, user);
    });
});