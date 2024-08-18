import User from '../models/User.js';

const loadPreferences = async (userId) => {
    try {
        console.log("loading preferences");
        const user = await User.findById(userId);
        if (!user) {
            console.log("User not found");
            throw new Error('User not found');
        }
        console.log("found", user.preferences);
        return user.preferences? user.preferences : {};
    } catch (error) {
        throw new Error('Error loading preferences');
    }
}

const savePreferences = async (userId, preferences) => {
    console.log("saving preferences service");
    try {
        console.log("finding user", userId);
        const user = await User.findById(userId);
        if (!user) {
            throw new Error('User not found');
        }
        console.log("saving preferences", preferences);
        user.preferences = user.preferences? { ...user.preferences, ...preferences } : preferences;
        console.log("saved", user.preferences);
        await user.save();
    } catch (error) {
        console.log(error);
        throw new Error('Error saving preferences');
    }
}

export default { loadPreferences, savePreferences };