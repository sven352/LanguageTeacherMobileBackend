import BotService from "../../services/botService.js";

// const botService = new BotService();

const generateFlashCards = async (req, res) => {
  try {
    const botService = new BotService();
    const { text } = req.body; // Adjust as per your frontend structure
    const flashCardContent = await botService.generateFlashCards(text);
    res.status(201).json({ flashCardContent });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export default { generateFlashCards };
