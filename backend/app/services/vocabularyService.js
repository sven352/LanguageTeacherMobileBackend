class VocabularyService {
  async readVocabularyFromFile(ui_language, study_language) {
    try {
      const vocabularyModule = await import(
        `../data/vocabulary/${ui_language}/${study_language}/vocabulary.js`
      );
      // console.log(vocabularyModule.default[0]);
      return vocabularyModule.default;
    } catch (err) {
      console.error("Error reading vocabulary file:", err.message);
    }
  }
}

export default VocabularyService;

// uncommend the lines below and test code with node js with: node vocabularyService.js
// const vocabularyService = new VocabularyService();
// vocabularyService.readVocabularyFromFile("de", "fr");
