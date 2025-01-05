// services/exerciseGenerator.js

import SpeechService from "./speechService.js";
import {
  shuffleArray,
  selectRandomItems,
} from "../utils/exerciseGeneratorUtility.js";
import BotService from "./botService.js";
import { ConsoleCallbackHandler } from "langchain/callbacks";

class ExerciseGenerator {
  constructor(uiLanguage, studyLanguage, options = {}) {
    this.uiLanguage = uiLanguage;
    this.studyLanguage = studyLanguage;
    this.speechService = new SpeechService(studyLanguage);
    this.botService = new BotService(uiLanguage, studyLanguage);

    // Default options if not provided
    this.vocab_topic_id = options.vocab_topic_id || []; // Array of lecture numbers or names
    this.tasks = options.tasks || []; // Initialize tasks to an empty array if not provided

    // 1. Has bug: One block is allways per-selected

    // Difficult Level: Easy
    this.tasks = ["fillTheBlank"];
    this.inputModalities = ["cloze"];
    this.outputModalities = ["choices"];

    // Difficult Level: Hard
    // this.tasks = ["fillTheBlank"];
    // this.inputModalities = ["cloze"];
    // this.outputModalities = ["keyboard"];

    //// Diffculty Level: easy-intermediate
    // this.tasks = ["translateSentence"];
    // this.inputModalities = ["text"];
    // this.outputModalities = ["blocks"];

    //// Diffculty Level: intermediate
    // this.tasks = ["translateSentence"];
    // this.inputModalities = ["text"];
    // this.outputModalities = ["choices"];

    //// Diffculty Level: hard
    // this.tasks = ["translateSentence"];
    // this.inputModalities = ["text"];
    // this.outputModalities = ["keyboard"];

    //// Diffculty Level: Easy
    // this.tasks = ["translateSentence"];
    // this.inputModalities = ["audio"];
    // this.outputModalities = ["choices"];

    //// Diffculty Level: Easy
    // this.tasks = ["translateSentence"];
    // this.inputModalities = ["audio"];
    // this.outputModalities = ["blocks"];

    //// Diffculty Level: hard
    // this.tasks = ["translateSentence"];
    // this.inputModalities = ["audio"];
    // this.outputModalities = ["keyboard"];

    // this.tasks = ["repeatSentence"];
    // this.inputModalities = ["audio"];
    // this.outputModalities = ["audio"];

    //// Diffculty Level: easy-intermediate
    // this.tasks = ["wordMatching"];
    // this.inputModalities = ["matching"];
    // this.outputModalities = ["matching"];

    // this.tasks = options.tasks || [];
    // this.inputModalities = options.inputModalities || [];
    // this.outputModalities = options.outputModalities || [];
    // this.tasks = ["wordMatching"];
    // this.inputModalities = ["matching"];
    // this.outputModalities = ["matching"];

    // Ou sont les toillettes? The "?" is split as a separat word
    // Für Lückentext kann man bei der "vous" und "te" die richtige Antwort nicht wissen, weil es nicht klar ist, ob es sich um eine formelle oder informelle Anrede handelt.
    // Bei 1. ist ein Block immer vor-ausgewählt
  }

  async generateExercises(vocabularyList) {
    console.log("inside generateExercises");
    // Filter vocabulary based on lectures
    if (this.vocab_topic_id.length > 0) {
      vocabularyList = vocabularyList.filter((vocab) =>
        this.vocab_topic_id.includes(Number(vocab.topic))
      );
    }

    // vocabularyList = vocabularyList.slice(0, 3);
    // console.log(vocabularyList);

    const exercises = [];

    for (const vocab of vocabularyList) {
      // Decide on the types of exercises to generate for each vocab entry
      console.log("vocab: ", vocab);
      const vocabExercises = await this.generateExercisesForVocab(
        vocab,
        vocabularyList
      );
      exercises.push(...vocabExercises);
    }

    return exercises;
  }

  async generateExercisesForVocab(vocab, vocabularyList) {
    const exercises = [];
    // Determine possible tasks for this vocab item
    const possibleTasks = this.getPossibleTasksForVocab(vocab);
    // If you have specific tasks defined (the ExerciseGenerator class can take a array of tasks as input), pick only those that are valid for the given vocabulary.
    // If no specific tasks are defined, choose one valid task at random.
    const selectedPossibleTasks =
      this.tasks.length > 0
        ? this.tasks.filter((task) => possibleTasks.includes(task))
        : [selectRandomItems(possibleTasks, 1)[0]];
    // Because we input 1 here, selectRandomItems will return an array with one element and [0] is not necessary???
    // selectedTasks is equal to
    // console.log(
    //   "selectedPossibleTasks tasks for vocab:",
    //   vocab,
    //   selectedPossibleTasks
    // );
    // // The following code uses the same vocab to create different exercises based on the selected tasks$
    for (const task of selectedPossibleTasks) {
      const exercise = await this.createExercise(task, vocab, vocabularyList);
      if (exercise) {
        exercises.push(exercise);
      }
    }
    return exercises;
  }

  getPossibleTasksForVocab(vocab) {
    const tasks = [];

    if (!vocab.is_sentence) {
      tasks.push("translateWord", "repeatWord", "wordMatching");
    }
    if (vocab.is_sentence) {
      tasks.push(
        "translateSentence",
        "repeatSentence",
        "fillTheBlank",
        "sentenceMatching"
      );
    }
    // console.log("Possible tasks for vocab:", vocab, tasks);

    return tasks;
  }

  async createExercise(task, vocab, vocabularyList) {
    console.log("------- inisde createExercise -------");
    // Determine valid modalities for the task and vocab
    const validModalities = this.getValidModalitiesForTaskAndVocab(task, vocab);
    console.log("validModalitiey: ", validModalities);
    // Select input/output modalities based on provided options or randomly
    const inputModality = this.selectModality("input", validModalities.input);
    const outputModality = this.selectModality(
      "output",
      validModalities.output
    );

    if (!inputModality || !outputModality) {
      // No valid modality found
      return null;
    }
    // Create the exercise based on the task
    switch (task) {
      case "translateWord":
        return this.createTranslateWordExercise(
          vocab,
          vocabularyList,
          inputModality,
          outputModality
        );
      case "translateSentence":
        return this.createTranslateSentenceExercise(
          vocab,
          vocabularyList,
          inputModality,
          outputModality
        );
      case "repeatWord":
        return this.createRepeatWordExercise(
          vocab,
          inputModality,
          outputModality
        );
      case "repeatSentence":
        return this.createRepeatSentenceExercise(
          vocab,
          inputModality,
          outputModality
        );
      case "fillTheBlank":
        return this.createFillInTheBlankExercise(
          vocab,
          vocabularyList,
          inputModality,
          outputModality
        );
      case "wordMatching": // Added this case
        return this.createWordMatchingExercise(
          vocabularyList,
          inputModality,
          outputModality
        );
      case "sentenceMatching": // Added this case
        return this.createSentenceMatchingExercise(
          vocabularyList,
          inputModality,
          outputModality
        );
      // Add more tasks as needed
      default:
        return null;
    }
  }

  getValidModalitiesForTaskAndVocab(task, vocab) {
    // Define possible modalities from the table
    const modalityTable = {
      // Task: { input: [modalities], output: [modalities] }
      translateWord: {
        input: ["audio", "text"],
        output: ["keyboard", "speaking"],
      },
      translateSentence: {
        input: ["text", "audio"], //["audio", "text"],
        output: ["choices", "blocks", "keyboard", "speaking"],
      },
      // repeatWord: {
      //   input: ["audio", "text"],
      //   output: ["keyboard"], //  "speaking",
      // },
      repeatSentence: {
        input: ["audio", "text"],
        output: ["audio", "choices", "blocks", "keyboard"], //"speaking",
      },
      fillTheBlank: {
        input: ["cloze"],
        output: ["choices", "keyboard"],
      },

      wordMatching: {
        input: ["matching"],
        output: ["matching"],
      },

      sentenceMatching: {
        input: ["matching"],
        output: ["matching"],
      },
      // Add more tasks as needed
    };

    const validModalities = modalityTable[task];

    // Filter modalities based on provided options
    const inputModalities =
      this.inputModalities.length > 0
        ? validModalities.input.filter((modality) =>
            this.inputModalities.includes(modality)
          )
        : validModalities.input;

    const outputModalities =
      this.outputModalities.length > 0
        ? validModalities.output.filter((modality) =>
            this.outputModalities.includes(modality)
          )
        : validModalities.output;

    return { input: inputModalities, output: outputModalities };
  }

  selectModality(type, modalities) {
    if (modalities.length === 0) {
      return null;
    }
    return selectRandomItems(modalities, 1)[0];
  }

  async createTranslateWordExercise(
    vocab,
    vocabularyList,
    inputModality,
    outputModality
  ) {
    const questionText =
      inputModality === "audio"
        ? vocab.study_vocabulary
        : vocab.study_vocabulary;
    const solution = vocab.ui_vocabulary;

    // Generate distractors
    const answerOptions = this.generateAnswerOptions(
      vocab,
      vocabularyList,
      "ui_vocabulary"
    );

    // Optionally synthesize audio
    let audioData = null;
    if (inputModality === "audio") {
      audioData = await this.speechService.synthesizeSpeech(
        vocab.study_vocabulary
      );
    }

    return {
      task: "translateSentence",
      inputModality,
      outputModality,
      question: {
        text: questionText,
        audio: audioData
          ? `data:audio/wav;base64,${audioData.toString("base64")}`
          : null,
        solution,
        translation: vocab.ui_vocabulary,
        answerOptions: answerOptions.map((text) => ({ text })),
      },
    };
  }

  // Similar methods for other tasks
  async createRepeatWordExercise(vocab, inputModality, outputModality) {
    const questionText = vocab.study_vocabulary;

    // Optionally synthesize audio
    let audioData = null;
    if (inputModality === "audio") {
      audioData = await this.speechService.synthesizeSpeech(questionText);
    }

    return {
      task: "repeatWord",
      inputModality,
      outputModality,
      question: {
        text: questionText,
        audio: audioData
          ? `data:audio/wav;base64,${audioData.toString("base64")}`
          : null,
        solution: vocab.study_vocabulary,
        translation: vocab.ui_vocabulary,
      },
    };
  }

  async createTranslateSentenceExercise(
    vocab,
    vocabularyList,
    inputModality,
    outputModality
  ) {
    const questionText =
      inputModality === "audio"
        ? vocab.study_vocabulary
        : vocab.study_vocabulary;

    console.log("questionText: ", questionText);

    const solution = vocab.ui_vocabulary;

    console.log("solution: ", solution);
    // Generate distractors
    const answerOptions = this.generateAnswerOptions(
      vocab,
      vocabularyList,
      "ui_vocabulary",
      true
    );

    console.log("answerOptions: ", answerOptions);

    console.log("vocab.study_vocabulary: ", vocab.study_vocabulary);
    // Optionally synthesize audio
    let audioData = null;
    if (inputModality === "audio") {
      audioData = await this.speechService.synthesizeSpeech(
        vocab.study_vocabulary
      );
    }

    console.log(audioData);

    return {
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
        answerOptions: answerOptions.map((text) => ({ text })),
      },
    };
  }

  async createRepeatSentenceExercise(vocab, inputModality, outputModality) {
    const questionText = vocab.study_vocabulary;

    // Optionally synthesize audio
    let audioData = null;
    if (inputModality === "audio") {
      audioData = await this.speechService.synthesizeSpeech(questionText);
    }

    return {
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
      },
    };
  }

  async createFillInTheBlankExercise(
    vocab,
    vocabularyList,
    inputModality,
    outputModality
  ) {
    // Take all the items from the vocabularyList
    // if its a word add it to the randomWordOptions array
    // if its a sentence, split it into words and add it to the randomWordOptions array
    // shuffle the randomWordOptions array

    const randomWordOptions = [];

    for (const voc of vocabularyList) {
      if (!voc.is_sentence) {
        randomWordOptions.push(voc.study_vocabulary);
      }

      if (voc.is_sentence) {
        const words = voc.study_vocabulary.split(" ");
        randomWordOptions.push(...words);
      }
    }
    // we need blank a random word from the input sentence and saved it as solution
    // everything before the blank is saved as beforeBlank
    // everything after the blank is saved as afterBlank
    // the vocab variable is the sentence that we want to use for the exercise
    const sentence = vocab.study_vocabulary;
    const words = sentence.split(" ");
    const randomIndex = Math.floor(Math.random() * words.length);
    const solution = words[randomIndex];

    // everything before the blank is saved as beforeBlank
    let beforeBlank = words.slice(0, randomIndex).join(" ");

    // everything after the blank is saved as afterBlank
    let afterBlank = words.slice(randomIndex + 1).join(" ");

    // Get 2 random values from the randomWordOptions array.
    // They are not allowed to be the same as the solution
    const answerOptions = selectRandomItems(randomWordOptions, 2).filter(
      (word) => word !== solution
    );

    // Ensure that answerOptions are in the correct format
    const formattedAnswerOptions = answerOptions.map((option) => ({
      text: option,
    }));

    // add the solution to the answerOptions array
    formattedAnswerOptions.push({ text: solution });

    // add a space after the beforeBlank
    if (beforeBlank !== "") {
      beforeBlank += " ";
    }

    // add a space before the afterBlank
    if (afterBlank !== "") {
      afterBlank = " " + afterBlank;
    }

    return {
      task: "fillTheBlank",
      inputModality: inputModality || "cloze",
      outputModality: outputModality || "choices",
      question: {
        beforeBlank,
        afterBlank,
        solution,
        translation: vocab.ui_vocabulary, // Use vocab translation if none provided
        answerOptions: formattedAnswerOptions,
      },
    };
  }

  async createWordMatchingExercise(
    vocabularyList,
    inputModality,
    outputModality
  ) {
    // Select a subset of words to include in the matching exercise
    // You can adjust the number of words as needed
    const words = vocabularyList.filter((vocab) => !vocab.is_sentence);
    const selectedWords = selectRandomItems(words, 3); // Adjust the number as needed

    console.log("selectedWords: ", selectedWords);

    // Map the selected words to the desired format
    const questionItems = selectedWords.map((vocab) => ({
      text: vocab.study_vocabulary,
      solution: vocab.ui_vocabulary,
      translation: vocab.ui_vocabulary, // Assuming the translation is the same as the solution
    }));

    return {
      task: "wordMatching",
      inputModality,
      outputModality,
      question: questionItems,
    };
  }

  async createSentenceMatchingExercise(
    vocabularyList,
    inputModality,
    outputModality
  ) {
    // Select a subset of sentences to include in the matching exercise
    // You can adjust the number of sentences as needed
    const sentences = vocabularyList.filter((vocab) => vocab.is_sentence);
    const selectedSentences = selectRandomItems(sentences, 3); // Adjust the number as needed

    // Map the selected sentences to the desired format
    const questionItems = selectedSentences.map((vocab) => ({
      text: vocab.study_vocabulary,
      solution: vocab.ui_vocabulary,
      translation: vocab.ui_vocabulary, // Assuming the translation is the same as the solution
    }));

    return {
      task: "sentenceMatching",
      inputModality,
      outputModality,
      question: questionItems,
    };
  }

  generateAnswerOptions(
    correctVocab,
    vocabularyList,
    vocabField,
    isSentence = false
  ) {
    // Exclude the correct answer
    const distractors = vocabularyList
      .filter((vocab) => vocab[vocabField] !== correctVocab[vocabField])
      .filter((vocab) => vocab.is_sentence === isSentence)
      .map((vocab) => vocab[vocabField]);

    // Select random distractors
    const selectedDistractors = selectRandomItems(distractors, 3);

    // Combine and shuffle options
    const options = [correctVocab[vocabField], ...selectedDistractors];
    return shuffleArray(options);
  }
}

export default ExerciseGenerator;

// async createFillInTheBlankExerciseBOT(vocab, inputModality, outputModality) {
//   const sentence = vocab.study_vocabulary;

//   const response = await this.botService.generateFillInBlankSentence(
//     sentence
//   );

//   if (!response) {
//     return null;
//   }

//   const { beforeBlank, afterBlank, solution, translation, answerOptions } =
//     response;

//   // Ensure that answerOptions are in the correct format
//   const formattedAnswerOptions = answerOptions.map((option) => ({
//     text: option.text,
//   }));

//   return {
//     task: "fillTheBlank",
//     inputModality: inputModality || "cloze",
//     outputModality: outputModality || "choices",
//     translation: translation || vocab.ui_vocabulary, // Use vocab translation if none provided
//     question: {
//       beforeBlank,
//       afterBlank,
//       solution,
//       answerOptions: formattedAnswerOptions,
//     },
//   };
// }
