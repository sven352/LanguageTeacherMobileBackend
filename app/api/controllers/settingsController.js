// settingsController.js
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import settingsService from "../../services/settingsService.js";
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const getPromptText = (req, res) => {
  const settingsFilePath = path.resolve(
    __dirname,
    "..",
    "..",
    "settings",
    "settings.prompt.json"
  );
  console.log("settingsFilePath: ", settingsFilePath);

  fs.readFile(settingsFilePath, "utf8", (err, data) => {
    console.log("settingsFilePath2", settingsFilePath);
    if (err) {
      console.error("Error reading settings file:", err);
      res.status(500).json({ message: "Error reading settings file" });
    } else {
      res.status(200).json(JSON.parse(data)); // Send JSON data as a response
    }
  });
};

const savePromptText = (req, res) => {
  const settingsFilePath = path.resolve(
    __dirname,
    "..",
    "..",
    "settings",
    "settings.prompt.json"
  );

  // New content received from the request
  const newContent = req.body.content;

  // Create an array with the new object structure
  const dataToSave = [
    {
      role: "system",
      content: newContent,
    },
  ];

  // Write the array to the JSON file
  fs.writeFile(
    settingsFilePath,
    JSON.stringify(dataToSave, null, 2), // Pretty-print the JSON
    "utf8",
    (err) => {
      if (err) {
        console.error("Error writing to settings file:", err);
        res.status(500).json({ message: "Error saving settings" });
      } else {
        res.status(200).json({ message: "Settings saved successfully" });
      }
    }
  );
};

const loadPreferences = async (req, res) => {
  const userId = req.user._id;
  try {
    const user = await settingsService.loadPreferences(userId);
    res.json(user.preferences);
  }
  catch (error) {
    res.status(500).json({ message: error.message });
  }
}

const savePreferences = async (req, res) => {
  console.log("saving preferences");
  const userId = req.user._id;
  const preferences = req.body.preferences;
  try {
    console.log("saving preferences :(", preferences, userId);
    await settingsService.savePreferences(userId, preferences);
    res.json({ message: 'Preferences saved successfully' });
  }
  catch (error) {
    res.status(500).json({ message: error.message });
  }
}


export default { getPromptText, savePromptText, loadPreferences, savePreferences };
