
import SpeechService from "./speechService.js";
import BotService from "./botService.js";
// import ExerciseSession from "../models/exerciseSessionModel.js"; 
// import Exercise from "../models/exerciseModel.js"; 
import pLimit from 'p-limit';
import {
  shuffleArray,
  selectRandomItems,
} from "../utils/exerciseBuilderUtility.js";
import generateAnswerOptions from "./tutor/nodes/generateAnswerOptions.js";
import generateClozeGame from "./tutor/nodes/clozeGameGenerator.js";

// import { json } from "sequelize";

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
      const exercise_session_id = `session-${Date.now()}`;
      const limit = pLimit(5); // only allow 5 concurrent builds
    
      // Wrap each build call in limit(...)
      const exercisePromises = vocabularyList.map((vocab) =>
        limit(async () => {
          const vocabExercises = await this.BuildExerciseForVocab(
            vocab,
            vocabularyList,
            vocab.task,
            vocab.inputModality,
            vocab.outputModality,
            exercise_session_id
          );
    
          if (!vocabExercises) return [];
    
          for (const exercise of vocabExercises) {
            exercise.corpus_id = vocab.corpus_id;
            exercise.vocab_topic_id = vocab.vocab_topic_id;
            exercise.grammar_topic_id = vocab.grammar_topic_id;
          }
    
          return vocabExercises;
        })
      );
    
      const exercisesArrays = await Promise.all(exercisePromises);
      return exercisesArrays.flat();
    }

  async BuildExerciseForVocab(vocab, vocabularyList, task, inputModality, outputModality, session_id) {
    if (!inputModality || !outputModality) {
      return null;
    }



    switch (task) {
      case "translateWord":
        return this.TranslateWordExercise(
          vocab,
          vocabularyList,
          inputModality,
          outputModality,
          session_id
        );
      case "translateSentence":
        return this.TranslateSentenceExercise(
          vocab,
          vocabularyList,
          inputModality,
          outputModality,
          session_id
        );
      case "repeatWord":
        return this.RepeatWordExercise(
          vocab,
          vocabularyList,
          inputModality,
          outputModality,
          session_id
        );
      case "repeatSentence":
        return this.RepeatSentenceExercise(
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
        return this.WordMatchingExercise(
          vocab,
          vocabularyList,
          inputModality,
          outputModality,
          session_id
        );
      case "sentenceMatching":
        return this.SentenceMatchingExercise(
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

  async TranslateWordExercise(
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
      { from: "foreign", input: "audio", to: "native", output: "blocks" },
      { from: "foreign", input: "text", to: "native", output: "blocks" },
      { from: "native", input: "text", to: "foreign", output: "blocks" },
      { from: "native", input: "text", to: "foreign", output: "text" },
      { from: "native", input: "text", to: "foreign", output: "audio" },
    ];

    const questionText =
    inputModality === "audio" ? vocab.study_vocabulary : vocab.ui_vocabulary;
    const solution =
    inputModality === "audio" ? vocab.ui_vocabulary : vocab.study_vocabulary;

    // const currentConfig = {
    //   from: vocab.study_language === this.studyLanguage ? "foreign" : "native",
    //   input: inputModality,
    //   to: vocab.study_language === this.studyLanguage ? "native" : "foreign",
    //   output: outputModality,
    // };

    const currentConfig = {
      from: vocab.from,
      input: inputModality,
      to: vocab.to,
      output: outputModality,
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
        "Invalid modality configuration for translateWord:",
        currentConfig,
        "Valid configurations are:",
        validConfigurations
      );
      return [];
    } else {  
      console.log("Valid modality configuration for translateWord:");

    }
  
    let audioData = null;
    if (inputModality === "audio") {
      audioData = await this.speechService.synthesizeSpeech(questionText);
    }

    const json = {
      task: "translateWord",
      inputModality,
      outputModality,
      question: {
        text: questionText,
        audio: null,
        solution,
        translation: vocab.ui_vocabulary,
        answerOptions: null,
      },
      exercise_session_id: session_id,
    };


    
    if (outputModality === "choices" || outputModality === "blocks") {
      try {
        const generatedOptions = await generateAnswerOptions(json, {
          uiLanguage: this.uiLanguage,
          studyLanguage: this.studyLanguage,
        });
  
        // If the LLM returns nothing or is malformed, generateOptions might fail
        // Check if we actually got an array
        if (!generatedOptions || !Array.isArray(generatedOptions) || !generatedOptions.length) {
          // fallback
          console.warn("LLM answerOptions is empty, falling back to selectAnswerOptions...");
          json.question.answerOptions = this.selectAnswerOptions(
            vocab,          // or pass the "correct" vocab
            vocabularyList, // or whichever list you want for distractors
            currentConfig.from === "foreign" ? "ui_vocabulary" : "study_vocabulary",
            /* isSentence= */ vocab.is_sentence
          );
        } else {
          json.question.answerOptions = generatedOptions;
        }
      } catch (err) {
        // If the LLM call fails, also do fallback
        console.error("LLM generateAnswerOptions error:", err);
        json.question.answerOptions = this.selectAnswerOptions(
          vocab,
          vocabularyList,
          currentConfig.from === "foreign" ? "ui_vocabulary" : "study_vocabulary",
          vocab.is_sentence
        );
      }
    }

    json.question.audio = audioData
    ? `data:audio/wav;base64,${Buffer.from(audioData).toString("base64")}`
    : null;
    return [json];
  }

  

    // Example: translateSentence
  // services/exerciseGenerator.js

  async TranslateSentenceExercise(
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
      { from: "native", input: "text", to: "foreign", output: "blocks" },
      { from: "native", input: "text", to: "foreign", output: "blocks" },
      { from: "native", input: "text", to: "foreign", output: "blocks" },
      
      { from: "native", input: "text", to: "foreign", output: "keyboard" },
      { from: "native", input: "text", to: "foreign", output: "audio" },
    ];

    // The goal of this seems to be that to verify that the user never
    const questionText =
      inputModality === "audio" ? vocab.study_vocabulary : vocab.ui_vocabulary;
    const solution =
      inputModality === "audio" ? vocab.ui_vocabulary : vocab.study_vocabulary;


    // const currentConfig = {
    //     from: vocab.study_language === this.studyLanguage ? "foreign" : "native",
    //     input: inputModality,
    //     to: vocab.study_language === this.studyLanguage ? "native" : "foreign",
    //     output: outputModality,
    //   };

    const currentConfig = {
      from: vocab.from,
      input: inputModality,
      to: vocab.to,
      output: outputModality,
    }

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
    // Synthesize speech if needed
    let audioData = null;
    if (inputModality === "audio") {
      audioData = await this.speechService.synthesizeSpeech(questionText);
    }

    const json = {
      task: "translateSentence",
      inputModality,
      outputModality,
      question: {
        text: questionText,
        audio: null,
        solution,
        translation: vocab.ui_vocabulary,
        answerOptions: null,
      },
      exercise_session_id: session_id,
    };


    
    if (outputModality === "choices" || outputModality === "blocks") {
      try {
        const generatedOptions = await generateAnswerOptions(json, {
          uiLanguage: this.uiLanguage,
          studyLanguage: this.studyLanguage,
        });
  
        // If the LLM returns nothing or is malformed, generateOptions might fail
        // Check if we actually got an array
        if (!generatedOptions || !Array.isArray(generatedOptions) || !generatedOptions.length) {
          // fallback
          console.warn("LLM answerOptions is empty, falling back to selectAnswerOptions...");
          json.question.answerOptions = this.selectAnswerOptions(
            vocab,          // or pass the "correct" vocab
            vocabularyList, // or whichever list you want for distractors
            currentConfig.from === "foreign" ? "ui_vocabulary" : "study_vocabulary",
            /* isSentence= */ vocab.is_sentence
          );
        } else {
          json.question.answerOptions = generatedOptions;
        }
      } catch (err) {
        // If the LLM call fails, also do fallback
        console.error("LLM generateAnswerOptions error:", err);
        json.question.answerOptions = this.selectAnswerOptions(
          vocab,
          vocabularyList,
          currentConfig.from === "foreign" ? "ui_vocabulary" : "study_vocabulary",
          vocab.is_sentence
        );
      }
    }

    json.question.audio = audioData
    ? `data:audio/wav;base64,${Buffer.from(audioData).toString("base64")}`
    : null;
    return [json];
  }






  async RepeatWordExercise(vocab, vocabularyList, inputModality, outputModality, session_id) {
    const validConfigurations = [
      { from: "foreign", input: "audio", to: "foreign", output: "choices" },
      { from: "foreign", input: "audio", to: "foreign", output: "blocks" },
      { from: "foreign", input: "audio", to: "foreign", output: "text"    }, // 'text' can correspond to letters/keyboard in practice
      { from: "foreign", input: "audio", to: "foreign", output: "keyboard" },
      { from: "foreign", input: "audio", to: "foreign", output: "audio"  }, // speaking
      { from: "foreign", input: "text",  to: "foreign", output: "audio"  }, // speaking
    ];

    const questionText = vocab.study_vocabulary;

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

    const json = {
      task: "repeatWord",
      inputModality,
      outputModality,
      question: {
        text: vocab.study_vocabulary,
        audio: null,
        solution: vocab.study_vocabulary,
        translation: vocab.ui_vocabulary,
        answerOptions: null,
      },
      exercise_session_id: session_id,
    };


    if (outputModality === "choices" || outputModality === "blocks") {
      try {
        const generatedOptions = await generateAnswerOptions(json, {
          uiLanguage: this.uiLanguage,
          studyLanguage: this.studyLanguage,
        });
  
        // If the LLM returns nothing or is malformed, generateOptions might fail
        // Check if we actually got an array
        if (!generatedOptions || !Array.isArray(generatedOptions) || !generatedOptions.length) {
          // fallback
          console.warn("LLM answerOptions is empty, falling back to selectAnswerOptions...");
          json.question.answerOptions = this.selectAnswerOptions(
            vocab,          // or pass the "correct" vocab
            vocabularyList, // or whichever list you want for distractors
            currentConfig.from === "foreign" ? "ui_vocabulary" : "study_vocabulary",
            /* isSentence= */ vocab.is_sentence
          );
        } else {
          json.question.answerOptions = generatedOptions;
        }
      } catch (err) {
        // If the LLM call fails, also do fallback
        console.error("LLM generateAnswerOptions error:", err);
        json.question.answerOptions = this.selectAnswerOptions(
          vocab,
          vocabularyList,
          currentConfig.from === "foreign" ? "ui_vocabulary" : "study_vocabulary",
          vocab.is_sentence
        );
      }
    }

    // Optionally synthesize audio
    let audioData = null;
    if (inputModality === "audio") {
      audioData = await this.speechService.synthesizeSpeech(questionText);
    }

    json.question.audio = audioData
    ? `data:audio/wav;base64,${Buffer.from(audioData).toString("base64")}`
    : null;
    return [json];
  }

  
  async RepeatSentenceExercise(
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
      { from: "foreign", input: "audio", to: "foreign", output: "keyboard" },
      { from: "foreign", input: "audio", to: "foreign", output: "audio" },
      { from: "foreign", input: "text",  to: "foreign", output: "audio" },
      { from: 'foreign', input: 'text', to: 'foreign', output: 'keyboard' }
    ];

    const questionText = vocab.study_vocabulary;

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

    const json = {
      task: "repeatSentence",
      inputModality,
      outputModality,
      question: {
        text: questionText,
        audio: null,
        solution: vocab.study_vocabulary,
        translation: vocab.ui_vocabulary,
        answerOptions: null,
      },
      exercise_session_id: session_id,
    };

    if (outputModality === "choices" || outputModality === "blocks") {
      try {
        const generatedOptions = await generateAnswerOptions(json, {
          uiLanguage: this.uiLanguage,
          studyLanguage: this.studyLanguage,
        });
  
        // If the LLM returns nothing or is malformed, generateOptions might fail
        // Check if we actually got an array
        if (!generatedOptions || !Array.isArray(generatedOptions) || !generatedOptions.length) {
          // fallback
          console.warn("LLM answerOptions is empty, falling back to selectAnswerOptions...");
          json.question.answerOptions = this.selectAnswerOptions(
            vocab,          // or pass the "correct" vocab
            vocabularyList, // or whichever list you want for distractors
            currentConfig.from === "foreign" ? "ui_vocabulary" : "study_vocabulary",
            /* isSentence= */ vocab.is_sentence
          );
        } else {
          json.question.answerOptions = generatedOptions;
        }
      } catch (err) {
        // If the LLM call fails, also do fallback
        console.error("LLM generateAnswerOptions error:", err);
        json.question.answerOptions = this.selectAnswerOptions(
          vocab,
          vocabularyList,
          currentConfig.from === "foreign" ? "ui_vocabulary" : "study_vocabulary",
          vocab.is_sentence
        );
      }
    }

    // Optionally synthesize audio
    let audioData = null;
    if (inputModality === "audio") {
      audioData = await this.speechService.synthesizeSpeech(questionText);
    }

    json.question.audio = audioData
    ? `data:audio/wav;base64,${Buffer.from(audioData).toString("base64")}`
    : null;
    return [json];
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
      console.error("Invalid modality configuration (cloze):", currentConfig);
      return [];
    }

    console.log("cloze vocab: ", vocab);
  
    // ** 1) Try LLM approach first **
    try {
      const clozeResult = await generateClozeGame(vocab, {
        uiLanguage: this.uiLanguage,
        studyLanguage: this.studyLanguage,
      });

      if (
        !clozeResult ||
        typeof clozeResult.beforeBlank !== "string" ||
        typeof clozeResult.afterBlank !== "string" ||  // Ensure it's a string, even if empty
        !Array.isArray(clozeResult.answerOptions) ||
        !clozeResult.answerOptions.length ||
        !clozeResult.solution
      ) {
        throw new Error("clozeResult is missing required fields");
      }
      
      
  
      // We have a successful LLM-based cloze
      const json = {
        task: "cloze",
        inputModality: inputModality || "cloze",
        outputModality: outputModality || "choices",
        question: {
          text: vocab.study_vocabulary,  // Full sentence for reference
          beforeBlank: clozeResult.beforeBlank,
          afterBlank: clozeResult.afterBlank,
          solution: clozeResult.solution,
          translation: vocab.ui_vocabulary,
          answerOptions: clozeResult.answerOptions,
        },
        exercise_session_id: session_id,
      };
      console.log("generated cloze exercise: ", JSON.stringify(json, null, 2));
  
      return [json];
  
    } catch (err) {
      console.error("LLM-based cloze generation failed, using fallback:", err);
  
      // ** 2) Fallback: Use your existing local logic **
      // Basic fallback logic from your existing code:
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
  
      // e.g. use your old local distractor approach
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
  
      const fallbackJson = {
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
      };
      console.log("fallbackJson: ", JSON.stringify(fallbackJson, null, 2));
  
      return [fallbackJson];
    }
  }

  async WordMatchingExercise(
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
      exercise_session_id: session_id,
    }];
  }

  async SentenceMatchingExercise(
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

  selectAnswerOptions(correctVocab, vocabularyList, vocabField, isSentence = true) {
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
      // Exclude the correct answer
      .filter((v) => v[vocabField] !== correctVocab[vocabField])
      // Match sentence/word type
      .filter((v) => v.is_sentence === isSentence)
      // Extract the desired field as a string
      .map((v) => v[vocabField]);
  
    // We want 3 distractors + 1 correct = 4 total in the final array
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
  
    // Combine correct answer with distractors
    const options = [correctVocab[vocabField], ...selectedDistractors];
  
    // Shuffle them to randomize order
    const shuffled = shuffleArray(options);
  
    // **Return array of objects**: [{ text: "string" }, { text: "string" }, ...]
    return shuffled.map((textItem) => ({ text: textItem }));
  }


}

export default ExerciseBuilder;







  /**
   * Old code for generating answerOptions (distractors + correct answer).
   */
  // selectAnswerOptions(
  //   correctVocab,
  //   vocabularyList,
  //   vocabField,
  //   isSentence = true
  // ) {
  //   // Hardcoded fallback arrays
  //   const fallbackWords = ["apple", "banana", "carrot", "dog", "elephant"];
  //   const fallbackSentences = [
  //     "The quick brown fox jumps over the lazy dog.",
  //     "She sells sea shells by the sea shore.",
  //     "How much wood would a woodchuck chuck?",
  //     "To be or not to be, that is the question.",
  //     "A journey of a thousand miles begins with a single step."
  //   ];
  
  //   // Filter distractors from the vocabularyList
  //   const distractors = vocabularyList
  //     .filter((v) => v[vocabField] !== correctVocab[vocabField]) // Exclude the correct answer
  //     .filter((v) => v.is_sentence === isSentence) // Match sentence/word type
  //     .map((v) => v[vocabField]); // Extract the desired field
  
  //   // Ensure enough distractors
  //   const requiredDistractors = 3;
  //   let selectedDistractors = selectRandomItems(distractors, requiredDistractors);
  
  //   // If not enough distractors, fill with fallback items
  //   if (selectedDistractors.length < requiredDistractors) {
  //     const fallbackPool = isSentence ? fallbackSentences : fallbackWords;
  //     const additionalDistractors = selectRandomItems(
  //       fallbackPool,
  //       requiredDistractors - selectedDistractors.length
  //     );
  //     selectedDistractors = [...selectedDistractors, ...additionalDistractors];
  //   }
  
  //   // Combine correct answer with distractors and shuffle
  //   const options = [correctVocab[vocabField], ...selectedDistractors];
  //   return shuffleArray(options);
  // }
  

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

  // Example of how to integrate the old generateAnswerOptions function into the TranslateWordExercise function
  // async TranslateSentenceExercise(
  //   vocab,
  //   vocabularyList,
  //   inputModality,
  //   outputModality,
  //   session_id
  // ) {

  //   const validConfigurations = [
  //     { from: "foreign", input: "audio", to: "native", output: "choices" },
  //     { from: "foreign", input: "text", to: "native", output: "choices" },
  //     { from: "native", input: "text", to: "foreign", output: "blocks" },
  //     { from: "native", input: "text", to: "foreign", output: "choices" },
  //     { from: "native", input: "text", to: "foreign", output: "keyboard" },
  //     { from: "native", input: "text", to: "foreign", output: "audio" },
  //   ];

  //   // The goal of this seems to be that to verify that the user never
  //   const questionText =
  //     inputModality === "audio" ? vocab.study_vocabulary : vocab.ui_vocabulary;
  //   const solution =
  //     inputModality === "audio" ? vocab.ui_vocabulary : vocab.study_vocabulary;


  //   const currentConfig = {
  //       from: vocab.study_language === this.studyLanguage ? "foreign" : "native",
  //       input: inputModality,
  //       to: vocab.study_language === this.studyLanguage ? "native" : "foreign",
  //       output: outputModality,
  //     };

  //   // Enforce specific restrictions for input/output modalities
  //   if (currentConfig.input === "audio" && currentConfig.from === "foreign" && currentConfig.output !== "choices") {
  //     console.error("Invalid configuration: When input is foreign audio, output must be native choices.");
  //     return [];
  //   }

  //   if (currentConfig.input === "text" && currentConfig.from === "foreign" && !["choices", "blocks", "keyboard", "audio"].includes(currentConfig.output)) {
  //     console.error("Invalid configuration: When input is foreign text, output must be native choices, blocks, keyboard, or audio.");
  //     return [];
  //   }

  //   const isValidConfiguration = validConfigurations.some(
  //     (config) =>
  //       config.from === currentConfig.from &&
  //       config.input === currentConfig.input &&
  //       config.to === currentConfig.to &&
  //       config.output === currentConfig.output
  //   );

  //   if (!isValidConfiguration) {
  //     console.error(
  //       "Invalid modality configuration for translateSentence:",
  //       currentConfig,
  //       "Valid configurations are:",
  //       validConfigurations
  //     );
  //     return [];
  //   }

  //   //  distractors
  //   // only generate AnswerOptions if outputModality is "choices" or "blocks"
  //   let answerOptions = null;
  //   if (outputModality === "choices" || outputModality === "blocks") {
  //     answerOptions = this.generateAnswerOptions(
  //     vocab,
  //     vocabularyList,
  //     currentConfig.from === "foreign" ? "ui_vocabulary" : "study_vocabulary"
  //     );
  //   }

  //   // Synthesize speech if needed
  //   let audioData = null;
  //   if (inputModality === "audio") {
  //     audioData = await this.speechService.synthesizeSpeech(questionText);
  //   }

  //   const json = {
  //     task: "translateSentence",
  //     inputModality,
  //     outputModality,
  //     question: {
  //       text: questionText,
  //       audio: audioData
  //         ? `data:audio/wav;base64,${Buffer.from(audioData).toString("base64")}`
  //         : null,
  //       solution,
  //       translation: vocab.ui_vocabulary,
  //       answerOptions: answerOptions
  //       ? answerOptions.map((text) => ({ text }))
  //       : [],
  //     },
  //     exercise_session_id: session_id,
  //   };
