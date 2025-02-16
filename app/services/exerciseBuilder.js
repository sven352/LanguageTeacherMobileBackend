
import SpeechService from "./speechService.js";
import BotService from "./botService.js";
// import ExerciseSession from "../models/exerciseSessionModel.js"; 
// import Exercise from "../models/exerciseModel.js"; 

import {
  shuffleArray,
  selectRandomItems,
} from "../utils/exerciseBuilderUtility.js";

class ExerciseBuilder {
  constructor(uiLanguage, studyLanguage, options = {}) {
    this.uiLanguage = uiLanguage;
    this.studyLanguage = studyLanguage;
    this.speechService = new SpeechService(studyLanguage);
    this.botService = new BotService(uiLanguage, studyLanguage);
  }



    /**
   * "High-level" method to create a full exercise session.
   * This is new. 
   *
   * @param {String|ObjectId} user_id  - ID of the user
   * @param {String} username          - username for reference
   * @param {String} exercise_session_id - unique identifier for this session
   * @param {Array} vocabularyList     - list of vocab items from DB or otherwise
   */


  async BuildExercises(vocabularyList) {

    const exercises = [];
    const exercise_session_id = `session-${Date.now()}`;

    for (const vocab of vocabularyList) {
      const vocabExercises = await this.BuildExerciseForVocab(
        vocab,
        vocabularyList,
        vocab.task,
        vocab.inputModality,
        vocab.outputModality,
        exercise_session_id
      );


      // Log the entire vocabExercises array with nested structure
      // console.log("vocabExercises (full structure): ", JSON.stringify(vocabExercises, null, 2));

      
  
      // log the exercies with audio removed
      if (!vocabExercises) {
        vocab.audio = null;
        console.error(`No exercises generated for vocab: ${JSON.stringify(vocab)}`);
        continue; // Skip if vocabExercises is null or invalid
      }
      

      exercises.push(...vocabExercises);

      for (const exercise of vocabExercises) {
        exercise.corpus_id = vocab.corpus_id;
        exercise.vocab_topic_id = vocab.vocab_topic_id;
        exercise.grammar_topic_id = vocab.grammar_topic_id;
      }
    }
    // Deep copy the exercises array into a new variable
    // const exercisesCopy = JSON.parse(JSON.stringify(exercises));
    // // only keep the first 20 characters of the base64 audio data
    // exercisesCopy.forEach(exercise => {
    //   if (exercise.question.audio) {
    //     exercise.question.audio = exercise.question.audio.slice(0, 30);
    //   }
    // });

    // console.log("exercisesCopy: ", JSON.stringify(exercisesCopy, null, 2));

    



    return exercises; // Still return them if needed
  }

  async BuildExerciseForVocab(vocab, vocabularyList, task, inputModality, outputModality, session_id) {
    if (!inputModality || !outputModality) {
      return null;
    }

    switch (task) {
      case "translateWord":
        return this.createTranslateWordExercise(
          vocab,
          vocabularyList,
          inputModality,
          outputModality,
          session_id
        );
      case "translateSentence":
        return this.createTranslateSentenceExercise(
          vocab,
          vocabularyList,
          inputModality,
          outputModality,
          session_id
        );
      case "repeatWord":
        return this.createRepeatWordExercise(
          vocab,
          vocabularyList,
          inputModality,
          outputModality,
          session_id
        );
      case "repeatSentence":
        return this.createRepeatSentenceExercise(
          vocab,
          vocabularyList,
          inputModality,
          outputModality,
          session_id
        );
      case "cloze":
        return this.createclozeExercise(
          vocab,
          vocabularyList,
          inputModality,
          outputModality,
          session_id
        );
      case "wordMatching":
        return this.createWordMatchingExercise(
          vocab,
          vocabularyList,
          inputModality,
          outputModality,
          session_id
        );
      case "sentenceMatching":
        return this.createSentenceMatchingExercise(
          vocab, 
          vocabularyList,
          inputModality,
          outputModality,
          session_id
        );
      default:
        console.error(`Unsupported task: ${task}`);
        return []; // Return an empty array for unsupported tasks
    }
  }

  async createTranslateWordExercise(
    vocab,
    vocabularyList,
    inputModality,
    outputModality,
    session_id
  ) {

    const validConfigurations = [
      { from: "foreign", input: "audio", to: "native", output: "choices" },
      { from: "foreign", input: "text", to: "native", output: "choices" },
      { from: "native", input: "text", to: "foreign", output: "choices" },
      { from: "native", input: "text", to: "foreign", output: "text" },
      { from: "native", input: "text", to: "foreign", output: "audio" },
    ];

    const questionText =
    inputModality === "audio" ? vocab.study_vocabulary : vocab.ui_vocabulary;
    const solution =
    inputModality === "audio" ? vocab.ui_vocabulary : vocab.study_vocabulary;

    const currentConfig = {
      from: vocab.study_language === this.studyLanguage ? "foreign" : "native",
      input: inputModality,
      to: vocab.study_language === this.studyLanguage ? "native" : "foreign",
      output: outputModality,
    };
  
    const isValidConfiguration = validConfigurations.some(
      (config) =>
        config.from === currentConfig.from &&
        config.input === currentConfig.input &&
        config.to === currentConfig.to &&
        config.output === currentConfig.output
    );
  
    if (!isValidConfiguration) {
      console.error(
        "Invalid modality configuration for translateWord:",
        currentConfig,
        "Valid configurations are:",
        validConfigurations
      );
      return [];
    } else {  
      console.log("Valid modality configuration for translateWord:");

    }
  
    // Generate distractors
    const answerOptions = this.generateAnswerOptions(
      vocab,
      vocabularyList,
      currentConfig.from === "foreign" ? "ui_vocabulary" : "study_vocabulary"
    );
    console.log("answerOptions: ", answerOptions);
  
    // Synthesize speech if needed
    let audioData = null;
    if (inputModality === "audio") {
      audioData = await this.speechService.synthesizeSpeech(questionText);
    }


  
    return [{
      task: "translateWord",
      inputModality,
      outputModality,
      question: {
        text: questionText,
        audio: audioData
          ? `data:audio/wav;base64,${Buffer.from(audioData).toString("base64")}`
          : null,
        solution,
        translation: vocab.ui_vocabulary,
        answerOptions: answerOptions
        ? answerOptions.map((text) => ({ text }))
        : [],
      },
      exercise_session_id: session_id,
    }];
  }
  

    // Example: translateSentence
  // services/exerciseGenerator.js

  async createTranslateSentenceExercise(
    vocab,
    vocabularyList,
    inputModality,
    outputModality,
    session_id
  ) {


    
        ////Validate modality combinations based on the table
    // task	complexity	from	inputModality	to	outputModality	answer
    // translate	sentence	foreign	audio	native	choices	choices
    // translate	sentence	foreign	text	native	choices	choices
    // translate	sentence	native	text	foreign	choices	choices
    // translate	sentene	native	text	foreign	blocks	blocks
    // translate	sentence	native	text	foreign	text	keyboard
    // translate	sentence	native	text	foreign	audio	speaking

    const validConfigurations = [
      { from: "foreign", input: "audio", to: "native", output: "choices" },
      { from: "foreign", input: "text", to: "native", output: "choices" },
      { from: "native", input: "text", to: "foreign", output: "blocks" },
      { from: "native", input: "text", to: "foreign", output: "choices" },
      { from: "native", input: "text", to: "foreign", output: "keyboard" },
      { from: "native", input: "text", to: "foreign", output: "audio" },
    ];

    // The goal of this seems to be that to verify that the user never
    const questionText =
      inputModality === "audio" ? vocab.study_vocabulary : vocab.ui_vocabulary;
    const solution =
      inputModality === "audio" ? vocab.ui_vocabulary : vocab.study_vocabulary;


    const currentConfig = {
        from: vocab.study_language === this.studyLanguage ? "foreign" : "native",
        input: inputModality,
        to: vocab.study_language === this.studyLanguage ? "native" : "foreign",
        output: outputModality,
      };

    // Enforce specific restrictions for input/output modalities
    if (currentConfig.input === "audio" && currentConfig.from === "foreign" && currentConfig.output !== "choices") {
      console.error("Invalid configuration: When input is foreign audio, output must be native choices.");
      return [];
    }

    if (currentConfig.input === "text" && currentConfig.from === "foreign" && !["choices", "blocks", "keyboard", "audio"].includes(currentConfig.output)) {
      console.error("Invalid configuration: When input is foreign text, output must be native choices, blocks, keyboard, or audio.");
      return [];
    }

    const isValidConfiguration = validConfigurations.some(
      (config) =>
        config.from === currentConfig.from &&
        config.input === currentConfig.input &&
        config.to === currentConfig.to &&
        config.output === currentConfig.output
    );

    if (!isValidConfiguration) {
      console.error(
        "Invalid modality configuration for translateSentence:",
        currentConfig,
        "Valid configurations are:",
        validConfigurations
      );
      return [];
    }

    // Generate distractors
    // only generate AnswerOptions if outputModality is "choices" or "blocks"
    let answerOptions = null;
    if (outputModality === "choices" || outputModality === "blocks") {
      answerOptions = this.generateAnswerOptions(
      vocab,
      vocabularyList,
      currentConfig.from === "foreign" ? "ui_vocabulary" : "study_vocabulary"
      );
    }

    // Synthesize speech if needed
    let audioData = null;
    if (inputModality === "audio") {
      audioData = await this.speechService.synthesizeSpeech(questionText);
    }

    return [{
      task: "translateSentence",
      inputModality,
      outputModality,
      question: {
        text: questionText,
        audio: audioData
          ? `data:audio/wav;base64,${Buffer.from(audioData).toString("base64")}`
          : null,
        solution,
        translation: vocab.ui_vocabulary,
        answerOptions: answerOptions
        ? answerOptions.map((text) => ({ text }))
        : [],
      },
      exercise_session_id: session_id,
    }];
  }

  async createRepeatWordExercise(vocab, vocabularyList, inputModality, outputModality, session_id) {

    const validConfigurations = [
      { from: "foreign", input: "audio", to: "foreign", output: "choices" },
      { from: "foreign", input: "audio", to: "foreign", output: "text"    }, // 'text' can correspond to letters/keyboard in practice
      { from: "foreign", input: "audio", to: "foreign", output: "keyboard" },
      { from: "foreign", input: "audio", to: "foreign", output: "audio"  }, // speaking
      { from: "foreign", input: "text",  to: "foreign", output: "audio"  }, // speaking
    ];


    // For "repeat word," we generally assume the vocab is in the study language => from=foreign
    // but if you need to handle another scenario, adapt it accordingly.
    const currentConfig = {
      from: "foreign",
      input: inputModality,
      to: "foreign",
      output: outputModality,
    };

    const isValidConfiguration = validConfigurations.some(
      (config) =>
        config.from === currentConfig.from &&
        config.input === currentConfig.input &&
        config.to === currentConfig.to &&
        config.output === currentConfig.output
    );

    if (!isValidConfiguration) {
      console.error(
        "Invalid modality configuration (repeatWord):",
        currentConfig,
        "Valid configurations are:",
        validConfigurations
      );
      return [];
    }

    // if outputModality is "choices", then generateAnswerOptions elif set answerOptions to null
    let answerOptions = null;

    if (outputModality === "choices" || outputModality === "blocks")  {
      answerOptions = this.generateAnswerOptions(
        vocab,
        vocabularyList,
        "study_vocabulary",
        false
      );
    }
    const questionText = vocab.study_vocabulary;

    // Optionally synthesize audio
    let audioData = null;
    if (inputModality === "audio") {
      audioData = await this.speechService.synthesizeSpeech(questionText);
    }

    return [
      {
        task: "repeatWord",
        inputModality,
        outputModality,
        question: {
          text: questionText,
          audio: audioData
            ? `data:audio/wav;base64,${Buffer.from(audioData).toString("base64")}`
            : null,
          solution: vocab.study_vocabulary,
          translation: vocab.ui_vocabulary,
          answerOptions: answerOptions
          ? answerOptions.map((text) => ({ text }))
          : [],
        },
        exercise_session_id: session_id,
      },
    ];
  }

  async createRepeatSentenceExercise(
    vocab,
    vocabularyList,
    inputModality,
    outputModality,
    session_id
  ) {

    const validConfigurations = [
      { from: "foreign", input: "audio", to: "foreign", output: "choices" },
      { from: "foreign", input: "audio", to: "foreign", output: "blocks" },
      { from: "foreign", input: "audio", to: "foreign", output: "text" },
      { from: "foreign", input: "audio", to: "foreign", output: "audio" },
      { from: "foreign", input: "text",  to: "foreign", output: "audio" },
    ];

    const currentConfig = {
      from: "foreign",
      input: inputModality,
      to: "foreign",
      output: outputModality,
    };

    const isValidConfiguration = validConfigurations.some(
      (config) =>
        config.from === currentConfig.from &&
        config.input === currentConfig.input &&
        config.to === currentConfig.to &&
        config.output === currentConfig.output
    );

    if (!isValidConfiguration) {
      console.error(
        "Invalid modality configuration (repeatSentence):",
        currentConfig,
        "Valid configurations are:",
        validConfigurations
      );
      return [];
    }

    let answerOptions = null;

    if (outputModality === "choices" || outputModality === "blocks") {
      answerOptions = this.generateAnswerOptions(
        vocab,
        vocabularyList,
        "study_vocabulary",
        false
      );
    }

    const questionText = vocab.study_vocabulary;


    // Optionally synthesize audio
    let audioData = null;
    if (inputModality === "audio") {
      audioData = await this.speechService.synthesizeSpeech(questionText);
    }

    return [
      {
        task: "repeatSentence",
        inputModality,
        outputModality,
        question: {
          text: questionText,
          audio: audioData
            ? `data:audio/wav;base64,${Buffer.from(audioData).toString("base64")}`
            : null,
          solution: vocab.study_vocabulary,
          translation: vocab.ui_vocabulary,
          answerOptions: answerOptions
          ? answerOptions.map((text) => ({ text }))
          : [],
        },
        exercise_session_id: session_id,
      },
    ];
  }
  

  async createclozeExercise(
    vocab,
    vocabularyList,
    inputModality,
    outputModality,
    session_id
  ) {

    const validConfigurations = [
      { from: "foreign", input: "cloze", to: "foreign", output: "choices" },
      { from: "foreign", input: "cloze", to: "foreign", output: "keyboard" },
      { from: "foreign", input: "cloze", to: "foreign", output: "blocks" },
    ];

    const currentConfig = {
      from: "foreign",
      input: inputModality,
      to: "foreign",
      output: outputModality,
    };

    const isValidConfiguration = validConfigurations.some(
      (config) =>
        config.from === currentConfig.from &&
        config.input === currentConfig.input &&
        config.to === currentConfig.to &&
        config.output === currentConfig.output
    );

    if (!isValidConfiguration) {
      console.error(
        "Invalid modality configuration (cloze):",
        currentConfig,
        "Valid configurations are:",
        validConfigurations
      );
      return [];
    }



    // Basic cloze generation
    const randomWordOptions = [];
    for (const voc of vocabularyList) {
      if (!voc.is_sentence) {
        randomWordOptions.push(voc.study_vocabulary);
      } else {
        // If is_sentence, split into words
        const words = voc.study_vocabulary.split(" ");
        randomWordOptions.push(...words);
      }
    }

    const sentence = vocab.study_vocabulary;
    const words = sentence.split(" ");
    const randomIndex = Math.floor(Math.random() * words.length);
    const solution = words[randomIndex];

    let beforeBlank = words.slice(0, randomIndex).join(" ");
    let afterBlank = words.slice(randomIndex + 1).join(" ");

    // Get 2 random distractors
    const distractors = selectRandomItems(randomWordOptions, 2).filter(
      (word) => word !== solution
    );

    const formattedAnswerOptions = [
      ...distractors.map((d) => ({ text: d })),
      { text: solution },
    ];

    if (beforeBlank !== "") {
      beforeBlank += " ";
    }
    if (afterBlank !== "") {
      afterBlank = " " + afterBlank;
    }

    return [
      {
        task: "cloze",
        inputModality: inputModality || "cloze",
        outputModality: outputModality || "choices",
        question: {
          text: sentence,
          beforeBlank,
          afterBlank,
          solution,
          translation: vocab.ui_vocabulary,
          answerOptions: formattedAnswerOptions,
        },
        exercise_session_id: session_id,
      },
    ];
  }

  async createWordMatchingExercise(
    vocab, 
    vocabularyList,
    inputModality,
    outputModality,
    session_id
  ) {
    const words = vocabularyList.filter((vocab) => !vocab.is_sentence);
    const selectedWords = selectRandomItems(words, 3);

    const questionItems = selectedWords.map((vocab) => ({
      text: vocab.study_vocabulary,
      solution: vocab.ui_vocabulary,
      translation: vocab.ui_vocabulary,
    }));

    return [{
      task: "wordMatching",
      inputModality,
      outputModality,
      question: questionItems,
      session
    }];
  }

  async createSentenceMatchingExercise(
    vocab,
    vocabularyList,
    inputModality,
    outputModality,
    session_id
  ) {
    const sentences = vocabularyList.filter((vocab) => vocab.is_sentence);
    const selectedSentences = selectRandomItems(sentences, 3);

    const questionItems = selectedSentences.map((vocab) => ({
      text: vocab.study_vocabulary,
      solution: vocab.ui_vocabulary,
      translation: vocab.ui_vocabulary,
    }));

    return [{
      task: "sentenceMatching",
      inputModality,
      outputModality,
      question: questionItems,
      exercise_session_id: session_id,
    }];
  }

  /**
   * Generates a set of answer options (distractors + correct answer).
   */
  generateAnswerOptions(
    correctVocab,
    vocabularyList,
    vocabField,
    isSentence = true
  ) {
    // Hardcoded fallback arrays
    const fallbackWords = ["apple", "banana", "carrot", "dog", "elephant"];
    const fallbackSentences = [
      "The quick brown fox jumps over the lazy dog.",
      "She sells sea shells by the sea shore.",
      "How much wood would a woodchuck chuck?",
      "To be or not to be, that is the question.",
      "A journey of a thousand miles begins with a single step."
    ];
  
    // Filter distractors from the vocabularyList
    const distractors = vocabularyList
      .filter((v) => v[vocabField] !== correctVocab[vocabField]) // Exclude the correct answer
      .filter((v) => v.is_sentence === isSentence) // Match sentence/word type
      .map((v) => v[vocabField]); // Extract the desired field
  
    // Ensure enough distractors
    const requiredDistractors = 3;
    let selectedDistractors = selectRandomItems(distractors, requiredDistractors);
  
    // If not enough distractors, fill with fallback items
    if (selectedDistractors.length < requiredDistractors) {
      const fallbackPool = isSentence ? fallbackSentences : fallbackWords;
      const additionalDistractors = selectRandomItems(
        fallbackPool,
        requiredDistractors - selectedDistractors.length
      );
      selectedDistractors = [...selectedDistractors, ...additionalDistractors];
    }
  
    // Combine correct answer with distractors and shuffle
    const options = [correctVocab[vocabField], ...selectedDistractors];
    return shuffleArray(options);
  }
  

  // generateAnswerOptions(
  //   correctVocab,
  //   vocabularyList,
  //   vocabField
  // ) {
  //   // Example logic for distractors
  //   const distractors = vocabularyList
  //     .filter((v) => v[vocabField] !== correctVocab[vocabField]) // get all vocab items that are not the correct one
  //     .map((v) => v[vocabField]); // get the vocab field
  //   console.log("distractors: ", distractors);
  //   const selectedDistractors = selectRandomItems(distractors, 3);
  //   const options = [correctVocab[vocabField], ...selectedDistractors];
  //   return shuffleArray(options);
  // }


  selectModality(type, modalities) {
    if (modalities.length === 0) {
      return null;
    }
    return selectRandomItems(modalities, 1)[0];
  }
  

}



export default ExerciseBuilder;
