import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
const __dirname = path.dirname(fileURLToPath(import.meta.url));


const getTranslations = (req, res) => {
    const lang = req.params.lang;
    const filePath = path.join(__dirname, "..", "..", "..", "translations", `${lang.split('-')[0]}.json`);
    console.log(filePath)
    fs.readFile(filePath, "utf8", (err, data) => {
        if (err) {
            console.error("Error reading translations file:", err);
            res.status(500).json({ message: "Error reading translations file" });
        } else {
            try {
                const jsonData = JSON.parse(data);
                res.set("Cache-Control", "public, max-age=3600");
                res.json(jsonData); // Send JSON data as a response
            } catch (error) {
                res.status(500).json({ message: "Error parsing translations file" });
            }
        }
    });
}

export default { getTranslations };
