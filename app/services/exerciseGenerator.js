// services/exerciseGenerator.js
import SpeechService from "./speechService.js";
import BotService from "./botService.js";
// import ExerciseSession from "../models/exerciseSessionModel.js"; 
// import Exercise from "../models/exerciseModel.js"; 

import {
  shuffleArray,
  selectRandomItems,
} from "../utils/exerciseGeneratorUtility.js";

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
   * "High-level" method to create a full exercise session.
   * This is new. 
   *
   * @param {String|ObjectId} user_id  - ID of the user
   * @param {String} username          - username for reference
   * @param {String} exercise_session_id - unique identifier for this session
   * @param {Array} vocabularyList     - list of vocab items from DB or otherwise
   */

  /**
   * Main method to generate exercises
   */

  // async generateExercisesSession({
  //   user_id,
  //   username,
  //   exercise_session_id,
  //   vocabularyList,
  // }) {
  //   // 1. Generate the array of exercises
  //   const exercises = await this.generateExercises(vocabularyList);

  //   // 2. Wrap them all in a single session
  //   const sessionDoc = new ExerciseSession({
  //     user_id,
  //     username,
  //     exercise_session_id,
  //     exercises,
  //     timestamp: new Date(),
  //   });

  //   // 3. Save to MongoDB
  //   await sessionDoc.save();

  //   // 4. Return the newly-created session doc
  //   return sessionDoc;
  // }


  async generateExercises(vocabularyList) {

    // Filter vocabulary if needed
    if (this.vocab_topic_id.length > 0) {
      vocabularyList = vocabularyList.filter((vocab) =>
        this.vocab_topic_id.includes(Number(vocab.topic))
      );
    }

    const exercises = [];

    for (const vocab of vocabularyList) {
      const tasksForThisVocab = vocab.assignedTasks
        ? vocab.assignedTasks
        : this.determineTasksForVocab(vocab);

      // Generate exercises for each vocab
      const vocabExercises = await this.generateExercisesForVocab(
        vocab,
        vocabularyList,
        tasksForThisVocab
      );

      // // Option 1: Save each exercise to DB here
      // for (const exercise of vocabExercises) {
      //   const newExercise = new Exercise(exercise);
      //   await newExercise.save();
      // }

      // Option 2: Just push and save later
      exercises.push(...vocabExercises);
    }

    // Option 2: If you prefer to save them all at once after generation, do so here:
    // for (const exercise of exercises) {
    //   const newExercise = new Exercise(exercise);
    //   await newExercise.save();
    // }

    return exercises; // Still return them if needed
  }

  /**
   * Example logic to determine tasks for a vocab item if not explicitly set
   */
  determineTasksForVocab(vocab) {
    if (vocab.difficulty === "easy") {
      return ["fillTheBlank", "translateSentence"];
    } else if (vocab.difficulty === "hard") {
      return ["repeatSentence", "translateSentence"];
    } else {
      return ["translateSentence", "fillTheBlank"];
    }
  }

  /**
   * Generate exercises for a single vocab item
   */
  async generateExercisesForVocab(vocab, vocabularyList, tasksForThisVocab) {
    const exercises = [];

    const possibleTasks = this.getPossibleTasksForVocab(vocab);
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

  async createExercise(task, vocab, vocabularyList) {
    console.log("------- inisde createExercise -------");

    const validModalities = this.getValidModalitiesForTaskAndVocab(task, vocab);
    const inputModality = this.selectModality("input", validModalities.input);
    const outputModality = this.selectModality("output", validModalities.output);

    if (!inputModality || !outputModality) {
      return null;
    }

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

  // -------------- continue your existing logic for each exercise type --------------

  getValidModalitiesForTaskAndVocab(task, vocab) {
    const modalityTable = {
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
        output: ["audio", "keyboard"],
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

    const validModalities = modalityTable[task] || { input: [], output: [] };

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

  selectModality(type, modalities) {
    if (modalities.length === 0) {
      return null;
    }
    return selectRandomItems(modalities, 1)[0];
  }

  // Example: translateWord
  async createTranslateWordExercise(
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
      "ui_vocabulary"
    );

    // Synthesize speech if needed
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

  // Example: translateSentence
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

    // Synthesize speech if needed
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
    // Example logic for distractors
    const distractors = vocabularyList
      .filter((v) => v[vocabField] !== correctVocab[vocabField])
      .filter((v) => v.is_sentence === isSentence)
      .map((v) => v[vocabField]);

    const selectedDistractors = selectRandomItems(distractors, 3);
    const options = [correctVocab[vocabField], ...selectedDistractors];
    return shuffleArray(options);
  }
}

export default ExerciseGenerator;
