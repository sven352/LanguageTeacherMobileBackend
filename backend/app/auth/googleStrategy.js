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
      console.log("Check if email already exists:", profile.emails[0].value)
      const existingEmailUser = await User.findOne({ email: profile.emails[0].value });
      if (existingEmailUser){
        console.log("This email is already registered with another account")
        return done(null, false)
      }
      console.log("Check if username already exists:", profile.displayName)
      const existingUsernameUser = await User.findOne({ username: profile.displayName });
      if (existingUsernameUser){
        console.log("This username is already registered with another account")
        return done(null, false)
      }
      const newUser = await new User({
        provider: 'google',
        googleId: profile.id,
        username: profile.displayName,
        email: profile.emails[0].value,
        emailVerified: true,
        role: 'user',
      }).save();
      console.log("Google, New user created")
      done(null, newUser);
      // console.log("would create new user")
      // return done(null, profile)

    } catch (error) {
      if (error.code === 11000) {
        if (error.keyPattern.username) {
          console.log("Username already exists")
        } else if (error.keyPattern.email) {
          console.log("Email already exists")
        } else {
          console.log("error", error)
        }
    }      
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