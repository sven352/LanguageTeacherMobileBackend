import passport from 'passport';
import GoogleStrategy from 'passport-google-oauth20';
import User from '../models/User.js';
import RegistrationToken from '../models/RegistrationToken.js';
import config from '../../config/config.js';

const googleLogin = new GoogleStrategy({
  callbackURL: `${config.BACKEND_URL}auth/google/redirect`,  //same URI as registered in Google console portal
  clientID: process.env.GOOGLE_CLIENT_ID, //replace with copied value from Google console
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  passReqToCallback: true  // Enable access to req in callback
},
  async (req, token, refreshToken, profile, done) => {
    try {
      const existingUser = await User.findOne({ googleId: profile.id });
      if (existingUser){
        console.log("Google, User already exists")
        return done(null, existingUser)
      }
    } catch (error) {
      console.log(error)
    }
    
    // For new users, check if this is a login or registration attempt
    try {
      // Extract state parameter
      let token = null;
      let isLogin = false;
      if (req.query.state) {
        try {
          const state = JSON.parse(req.query.state);
          token = state.token;
          isLogin = state.isLogin;
        } catch (e) {
          console.log("Could not parse state parameter");
        }
      }
      
      // If this is a login attempt (no token) and user doesn't exist, fail with message
      if (isLogin && !token) {
        console.log("User tried to login but account doesn't exist");
        return done(null, false, { message: 'no_account' });
      }
      
      // For registration, validate registration token
      if (!token) {
        console.log("Missing registration token for new user");
        return done(null, false, { message: 'invalid_reg_token' });
      }
      
      const registrationToken = await RegistrationToken.findOne({ token, isValid: true });
      if (!registrationToken) {
        console.log("Invalid or expired registration token");
        return done(null, false, { message: 'invalid_reg_token' });
      }
      
      // Invalidate the token after use (one-time use)
      registrationToken.isValid = false;
      await registrationToken.save();
      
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