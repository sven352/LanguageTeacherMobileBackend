import mongoose from 'mongoose';

const RegistrationTokenSchema = new mongoose.Schema({
  token: {
    type: String,
    required: true,
    unique: true,
  },
  isValid: {
    type: Boolean,
    default: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
    expires: 600, // Token expires in 10 minutes
  },
});

const RegistrationToken = mongoose.model('RegistrationToken', RegistrationTokenSchema);

export default RegistrationToken;
