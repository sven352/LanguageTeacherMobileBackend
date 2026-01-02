import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
const __dirname = path.dirname(fileURLToPath(import.meta.url));


const getTranslations = (req, res) => {
    const lang = req.params.lang;
    const langCode = lang.split('-')[0];
    const filePath = path.join(__dirname, "..", "..", "..", "translations", `${langCode}.json`);

    fs.readFile(filePath, "utf8", (err, data) => {
        if (err) {
            console.error(`Error reading translations file for ${langCode}:`, err);
            res.status(500).json({ message: "Error reading translations file", lang: langCode });
        } else {
            try {
                const jsonData = JSON.parse(data);
                res.set("Cache-Control", "public, max-age=3600");
                res.json(jsonData);
            } catch (error) {
                console.error(`Error parsing translations file for ${langCode}:`, error);
                res.status(500).json({ message: "Error parsing translations file", lang: langCode });
            }
        }
    });
}

export default { getTranslations };
