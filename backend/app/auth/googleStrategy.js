import passport from 'passport';
import GoogleStrategy from 'passport-google-oauth20';
import User from '../models/User.js';
import config from '../../config/config.js';

const googleLogin = new GoogleStrategy({
  callbackURL: `${config.BACKEND_URL}auth/google/redirect`,  //same URI as registered in Google console portal
  clientID: process.env.GOOGLE_CLIENT_ID, //replace with copied value from Google console
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
},
  async (accessToken, refreshToken, profile, done) => {
    try {
      const existingUser = await User.findOne({ googleId: profile.id });
      if (existingUser){
        console.log("Google, User already exists")
        return done(null, existingUser)
      }
    } catch (error) {
      console.log(error)
    }

    try {
      const newUser = await new User({
        provider: 'google',
        googleId: profile.id,
        username: profile.displayName,
        email: profile.emails[0].value,
        role: 'user',
      }).save();
      console.log("Google, New user created")
      done(null, newUser);
      // console.log("would create new user")
      // return done(null, profile)

    } catch (error) {
      console.log(error)
    }
  }
);
passport.serializeUser((user, done) => {
  done(null, user._id); 
});

passport.deserializeUser((_id, done) => {
  User.findById(_id, (err, user) => {
    done(err, user);
  });
});
passport.use(googleLogin);