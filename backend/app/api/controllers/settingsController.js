// settingsController.js
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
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

export default { getPromptText };
