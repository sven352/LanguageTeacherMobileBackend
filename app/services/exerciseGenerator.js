// services/exerciseGenerator.js

import SpeechService from "./speechService.js";
import {
  shuffleArray,
  selectRandomItems,
} from "../utils/exerciseGeneratorUtility.js";
import BotService from "./botService.js";

class ExerciseGenerator {
  constructor(uiLanguage, studyLanguage, options = {}) {
    this.uiLanguage = uiLanguage;
    this.studyLanguage = studyLanguage;
    this.speechService = new SpeechService(studyLanguage);
    this.botService = new BotService(uiLanguage, studyLanguage);

    // The vocab_topic_id, tasks, inputModalities, and outputModalities can still be provided as global "defaults".
    // But we'll no longer "force" any single set for all vocab items.
    this.vocab_topic_id = options.vocab_topic_id || [];
    //  ┌─────────────────────────────────────────────────────┐
    //  │  tasks, inputModalities, outputModalities as array │
    //  └─────────────────────────────────────────────────────┘
    this.tasks = options.tasks || []; 
    this.inputModalities = options.inputModalities || [];
    this.outputModalities = options.outputModalities || [];
  }

  /**
   * Main method to generate exercises for a list of vocabulary items.
   * 
   * @param {Array} vocabularyList - Array of vocabulary items. 
   *        Each item can also include additional fields like:
   *         { 
   *            difficulty: 'easy' | 'intermediate' | 'hard', // or whatever logic
   *            assignedTasks: ['fillTheBlank', 'translateSentence'], // or single string
   *            ...
   *         }
   * @returns {Array} - An array of generated exercises.
   */
  async generateExercises(vocabularyList) {
    console.log("inside generateExercises");

    // If the user has provided specific topic filters, apply them
    if (this.vocab_topic_id.length > 0) {
      vocabularyList = vocabularyList.filter((vocab) =>
        this.vocab_topic_id.includes(Number(vocab.topic))
      );
    }

    const exercises = [];

    for (const vocab of vocabularyList) {
      // Step 1: Let the AI Tutor choose tasks for each vocab.
      //         This can be stored in the vocab itself or done here with some function.
      // Example: if your AI Tutor already sets "assignedTasks" on vocab, use that:
      const tasksForThisVocab = vocab.assignedTasks
        ? vocab.assignedTasks
        : this.determineTasksForVocab(vocab); 
        // fallback method if no tasks are specifically assigned

      // Step 2: For each task, generate the exercise
      const vocabExercises = await this.generateExercisesForVocab(
        vocab,
        vocabularyList,
        tasksForThisVocab
      );

      exercises.push(...vocabExercises);
    }

    return exercises;
  }

  /**
   * Example logic to determine tasks for a vocab item if not explicitly set by the AI Tutor.
   * 
   * @param {Object} vocab - single vocabulary item
   * @returns {Array} - array of tasks
   */
  determineTasksForVocab(vocab) {
    // Example logic: choose tasks based on difficulty
    // You can make this as advanced as you want, e.g. referencing user mistakes, etc.

    if (vocab.difficulty === "easy") {
      // Maybe for easy items, we want to challenge them with more advanced tasks
      return ["fillTheBlank", "translateSentence"];
    } else if (vocab.difficulty === "hard") {
      // For hard items, we might pick simpler tasks or tasks that are more guided
      return ["repeatSentence", "translateSentence"];
    } else {
      // intermediate or unknown difficulty
      return ["translateSentence", "fillTheBlank"];
    }
  }

  /**
   * Given a single vocab item and the entire vocabularyList, plus a list of tasks,
   * generate the exercises.
   */
  async generateExercisesForVocab(vocab, vocabularyList, tasksForThisVocab) {
    const exercises = [];

    // Filter tasks to only those that are actually possible for this vocab 
    // (e.g., word vs. sentence).
    const possibleTasks = this.getPossibleTasksForVocab(vocab);

    // Ensure the tasks chosen by the AI tutor are valid 
    // (or default to random if none are valid).
    const validTasks =
      tasksForThisVocab.length > 0
        ? tasksForThisVocab.filter((task) => possibleTasks.includes(task))
        : [selectRandomItems(possibleTasks, 1)[0]];

    for (const task of validTasks) {
      const exercise = await this.createExercise(task, vocab, vocabularyList);
      if (exercise) {
        exercises.push(exercise);
      }
    }

    return exercises;
  }

  /**
   * Returns tasks that are *theoretically* possible for a given vocab item.
   * E.g., "translateWord" only makes sense if !vocab.is_sentence
   */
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
    return tasks;
  }

  /**
   * Creates an exercise for a single task & vocab item.
   * This function also picks input/output modalities if they're not 
   * explicitly set by the AI tutor.
   */
  async createExercise(task, vocab, vocabularyList) {
    console.log("------- inisde createExercise -------");

    // 1. Determine valid modalities for the task & vocab
    const validModalities = this.getValidModalitiesForTaskAndVocab(task, vocab);
    console.log("validModalities: ", validModalities);

    // 2. Select input/output modalities from what's valid and what's requested globally.
    const inputModality = this.selectModality("input", validModalities.input);
    const outputModality = this.selectModality("output", validModalities.output);

    if (!inputModality || !outputModality) {
      // No valid modality found
      return null;
    }

    // 3. Create the exercise based on the task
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
      case "wordMatching":
        return this.createWordMatchingExercise(
          vocabularyList,
          inputModality,
          outputModality
        );
      case "sentenceMatching":
        return this.createSentenceMatchingExercise(
          vocabularyList,
          inputModality,
          outputModality
        );
      default:
        return null;
    }
  }

  /**
   * Defines valid input/output modalities per task.
   */
  getValidModalitiesForTaskAndVocab(task, vocab) {
    // Define possible modalities from the table
    const modalityTable = {
      // Task: { input: [modalities], output: [modalities] }
      translateWord: {
        input: ["audio", "text"],
        output: ["keyboard", "audio"],
      },
      translateSentence: {
        input: ["audio", "text"],
        output: ["choices", "blocks", "keyboard", "audio"],
      },
      repeatWord: {
        input: ["audio", "text"],
        output: ["audio", "keyboard", ],
      },
      repeatSentence: {
        input: ["audio", "text"],
        output: ["audio", "choices", "blocks", "keyboard"],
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
    };

    const validModalities = modalityTable[task];
    if (!validModalities) {
      // If the task doesn't exist in the table, return empty arrays
      return { input: [], output: [] };
    }

    // Filter possible input modalities with what is requested (if any)
    const inputModalities =
      this.inputModalities.length > 0
        ? validModalities.input.filter((modality) =>
            this.inputModalities.includes(modality)
          )
        : validModalities.input;

    // Filter possible output modalities with what is requested (if any)
    const outputModalities =
      this.outputModalities.length > 0
        ? validModalities.output.filter((modality) =>
            this.outputModalities.includes(modality)
          )
        : validModalities.output;

    return { input: inputModalities, output: outputModalities };
  }

  /**
   * Select a random modality from the valid ones if multiple are available.
   */
  selectModality(type, modalities) {
    if (modalities.length === 0) {
      return null;
    }
    // For maximum flexibility, we randomly pick one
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
      audioData = await this.speechService.synthesizeSpeech(questionText);
    }

    return {
      task: "translateWord",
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

  async createTranslateSentenceExercise(
    vocab,
    vocabularyList,
    inputModality,
    outputModality
  ) {
    const questionText = vocab.study_vocabulary;
    const solution = vocab.ui_vocabulary;

    // Generate distractors
    const answerOptions = this.generateAnswerOptions(
      vocab,
      vocabularyList,
      "ui_vocabulary",
      true
    );

    // Optionally synthesize audio
    let audioData = null;
    if (inputModality === "audio") {
      audioData = await this.speechService.synthesizeSpeech(questionText);
    }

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
    const randomWordOptions = [];

    for (const voc of vocabularyList) {
      if (!voc.is_sentence) {
        randomWordOptions.push(voc.study_vocabulary);
      } else {
        // If is_sentence, split into words and include them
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

    // Format the answer options
    const formattedAnswerOptions = [
      ...distractors.map((d) => ({ text: d })),
      { text: solution },
    ];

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
        translation: vocab.ui_vocabulary,
        answerOptions: formattedAnswerOptions,
      },
    };
  }

  async createWordMatchingExercise(
    vocabularyList,
    inputModality,
    outputModality
  ) {
    const words = vocabularyList.filter((vocab) => !vocab.is_sentence);
    const selectedWords = selectRandomItems(words, 3);

    const questionItems = selectedWords.map((vocab) => ({
      text: vocab.study_vocabulary,
      solution: vocab.ui_vocabulary,
      translation: vocab.ui_vocabulary,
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
    const sentences = vocabularyList.filter((vocab) => vocab.is_sentence);
    const selectedSentences = selectRandomItems(sentences, 3);

    const questionItems = selectedSentences.map((vocab) => ({
      text: vocab.study_vocabulary,
      solution: vocab.ui_vocabulary,
      translation: vocab.ui_vocabulary,
    }));

    return {
      task: "sentenceMatching",
      inputModality,
      outputModality,
      question: questionItems,
    };
  }

  /**
   * Generates a set of answer options (distractors + correct answer).
   */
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

    // Combine and shuffle
    const options = [correctVocab[vocabField], ...selectedDistractors];
    return shuffleArray(options);
  }
}

export default ExerciseGenerator;
