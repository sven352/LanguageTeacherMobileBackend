// AssignmentExerciseBuilder.js
import BotService from "./botService.js";
import pLimit from "p-limit";
import fetch from "node-fetch";
import generateWordExercises from "./tutor/nodes/generateWordExercisesNew.js";
import generateSentenceExercises from "./tutor/nodes/generateSentenceExercisesNew.js";
import generateAnswerOptions from "./tutor/nodes/generateAnswerOptions.js";

/**
 * Exercise builder adapted for the Assignment/Lesson structure
 * Works with vocabulary items from assignments rather than corpus items
 */
class AssignmentExerciseBuilder {
  constructor(uiLanguage, studyLanguage, options = {}) {
    this.uiLanguage = uiLanguage;
    this.studyLanguage = studyLanguage;
    this.user_id = options.user_id;
    this.botService = new BotService(uiLanguage, studyLanguage);
  }

  // Utility to fetch audio from URL and convert to base64
  async fetchAudioAsBase64(audioUrl) {
    if (!audioUrl) return null;
    try {
      const response = await fetch(audioUrl);
      if (!response.ok) {
        console.error(`Failed to fetch audio: ${response.status} ${response.statusText}`);
        return null;
      }
      const buffer = await response.buffer();
      const base64 = buffer.toString("base64");
      // Return with proper data URL prefix for audio/mpeg (most TTS services use MP3)
      return `data:audio/mpeg;base64,${base64}`;
    } catch (error) {
      console.error("Error fetching audio:", error);
      return null;
    }
  }

  /**
   * Build exercises for selected vocabulary items from an assignment
   * @param {Array} vocabularyItems - Array of vocabulary items with their IDs
   * @param {Object} studentProgress - Student's progress data for personalization
   * @param {Object} config - Configuration (tasks, modalities, etc.)
   */
  async buildExercises(vocabularyItems, studentProgress = null, config = {}) {
    console.log("[AssignmentExerciseBuilder] buildExercises called with:", {
      vocabularyItemsCount: vocabularyItems?.length,
      hasStudentProgress: !!studentProgress,
      config
    });
    
    let { tasks = [], inputModalities = [], outputModalities = [] } = config;

    tasks = Array.isArray(tasks) ? tasks : typeof tasks === "string" ? JSON.parse(tasks) : [];
    inputModalities = Array.isArray(inputModalities) ? inputModalities : typeof inputModalities === "string" ? JSON.parse(inputModalities) : [];
    outputModalities = Array.isArray(outputModalities) ? outputModalities : typeof outputModalities === "string" ? JSON.parse(outputModalities) : [];
    
    console.log("[AssignmentExerciseBuilder] Parsed config:", { tasks, inputModalities, outputModalities });

    const exercise_session_id = `session-${Date.now()}`;
    const limit = pLimit(5); // Limit to 5 concurrent builds

    const hasExplicitConfig =
      tasks.length > 0 && inputModalities.length > 0 && outputModalities.length > 0;

    console.log("[AssignmentExerciseBuilder] hasExplicitConfig:", hasExplicitConfig);

    let itemsWithConfig;
    if (hasExplicitConfig) {
      // Use provided config for all items
      console.log("[AssignmentExerciseBuilder] Using explicit config for all items");
      itemsWithConfig = vocabularyItems.flatMap((item) =>
        tasks.map((task) => ({
          ...item,
          task,
          inputModality: inputModalities[0],
          outputModality: outputModalities[0],
        }))
      );
      console.log("[AssignmentExerciseBuilder] Created", itemsWithConfig.length, "item-config combinations");
    } else {
      // Generate personalized configs based on student progress
      console.log("[AssignmentExerciseBuilder] Generating personalized exercise configs based on student progress...");
      try {
        itemsWithConfig = await this.generateExerciseConfigs(vocabularyItems, studentProgress);
        console.log("[AssignmentExerciseBuilder] Generated", itemsWithConfig?.length, "personalized configs");
      } catch (error) {
        console.error("[AssignmentExerciseBuilder] Error generating personalized configs:", error);
        throw error;
      }
    }

    console.log(`[AssignmentExerciseBuilder] Building exercises for ${itemsWithConfig.length} item-config combinations...`);
    const exercisePromises = itemsWithConfig.map((item, index) => {
      console.log(`[AssignmentExerciseBuilder] Queuing exercise ${index + 1}:`, {
        itemType: item.itemType,
        task: item.task,
        inputModality: item.inputModality,
        outputModality: item.outputModality,
        text: item.studyLanguageText?.substring(0, 30)
      });
      return limit(() => this.buildExerciseForItem(item, vocabularyItems, exercise_session_id));
    });

    console.log("[AssignmentExerciseBuilder] Waiting for all exercises to build...");
    const exercisesArrays = await Promise.all(exercisePromises);
    const exercises = exercisesArrays.flat().filter(Boolean);
    console.log(`[AssignmentExerciseBuilder] Successfully built ${exercises.length} exercises out of ${itemsWithConfig.length} attempts`);
    
    if (exercises.length === 0) {
      console.error("[AssignmentExerciseBuilder] WARNING: No exercises were successfully built!");
    }
    
    return exercises;
  }

  /**
   * Generate personalized exercise configs based on item type and student progress
   */
  async generateExerciseConfigs(vocabularyItems, studentProgress) {
    console.log("[AssignmentExerciseBuilder.generateExerciseConfigs] Starting with", vocabularyItems.length, "items");
    
    // Backwards compatible: check for itemType, or infer from studyLanguageText
    const wordItems = vocabularyItems.filter((item) => {
    //     console.log("[AssignmentExerciseBuilder.generateExerciseConfigs] Checking item for word type:", item.studyLanguageText);
    //   console.log("item.itemType:", item.itemType);
        if (item.itemType) return item.itemType === "word";
      // Fallback: consider it a word if it has no spaces or has very few words
      const wordCount = item.studyLanguageText?.trim().split(/\s+/).length || 0;
    //   console.log("wordcount:", wordCount)
      return wordCount <= 2; // Adjust threshold as needed
    });
    
    const sentenceItems = vocabularyItems.filter((item) => {
      if (item.itemType) return item.itemType === "sentence";
      // Fallback: consider it a sentence if it has multiple words
      const wordCount = item.studyLanguageText?.trim().split(/\s+/).length || 0;
      return wordCount > 2; // Adjust threshold as needed
    });
    
    console.log("[AssignmentExerciseBuilder.generateExerciseConfigs] Item breakdown:", {
      words: wordItems.length,
      sentences: sentenceItems.length
    });

    // Prepare data for LLM with progress information
    const wordData = wordItems.map((item) => {
      const progress = studentProgress?.vocabularyProgress?.find(
        vp => vp.vocabularyItemId.toString() === item._id.toString()
      );
      
      return {
        vocabulary_item_id: item._id,
        study_vocabulary: item.studyLanguageText,
        ui_vocabulary: item.translationText,
        is_sentence: false,
        progress: progress ? {
          attemptsCount: progress.attemptsCount,
          correctCount: progress.correctCount,
          incorrectCount: progress.incorrectCount,
          status: progress.status,
          exerciseTypePerformance: progress.exerciseTypePerformance ?
            Object.fromEntries(progress.exerciseTypePerformance) : {},
        } : null,
      };
    });

    const sentenceData = sentenceItems.map((item) => {
      const progress = studentProgress?.vocabularyProgress?.find(
        vp => vp.vocabularyItemId.toString() === item._id.toString()
      );
      
      return {
        vocabulary_item_id: item._id,
        study_vocabulary: item.studyLanguageText,
        ui_vocabulary: item.translationText,
        is_sentence: true,
        progress: progress ? {
          attemptsCount: progress.attemptsCount,
          correctCount: progress.correctCount,
          incorrectCount: progress.incorrectCount,
          status: progress.status,
          exerciseTypePerformance: progress.exerciseTypePerformance ?
            Object.fromEntries(progress.exerciseTypePerformance) : {},
        } : null,
      };
    });

    console.log("[AssignmentExerciseBuilder.generateExerciseConfigs] Calling LLM generators...", {
      wordDataCount: wordData.length,
      sentenceDataCount: sentenceData.length
    });
    
    const [wordConfigs, sentenceConfigs] = await Promise.all([
      wordData.length > 0 ? generateWordExercises(wordData, {
        configurable: {
          uiLanguage: this.uiLanguage,
          studyLanguage: this.studyLanguage,
          userId: this.user_id
        },
      }) : [],
      sentenceData.length > 0 ? generateSentenceExercises(sentenceData, {
        configurable: {
          uiLanguage: this.uiLanguage,
          studyLanguage: this.studyLanguage,
          userId: this.user_id
        },
      }) : [],
    ]);

    console.log("[AssignmentExerciseBuilder.generateExerciseConfigs] LLM generators returned:", {
      wordConfigs: wordConfigs?.length,
      sentenceConfigs: sentenceConfigs?.length
    });

    const allConfigs = [...wordConfigs, ...sentenceConfigs];
    console.log("[AssignmentExerciseBuilder.generateExerciseConfigs] Total configs:", allConfigs.length);
    console.log("[AssignmentExerciseBuilder.generateExerciseConfigs] Sample config:", allConfigs[0]);
    return vocabularyItems.map((item) => {
      const config = allConfigs.find(
        (c) => c.vocabulary_item_id?.toString() === item._id.toString()
      );
      if (config) {
        return { ...item, ...config };
      }
      return null;
    }).filter(Boolean);
  }

  async buildExerciseForItem(item, vocabularyItems, session_id) {
    console.log("[AssignmentExerciseBuilder.buildExerciseForItem] Building exercise for:", {
      text: item.studyLanguageText?.substring(0, 30),
      itemType: item.itemType,
      task: item.task,
      inputModality: item.inputModality,
      outputModality: item.outputModality
    });
    
    const { task, inputModality, outputModality } = item;
    const direction = "uiToStudy"; // Default direction
    const { from, to } = this.determineFromTo(task, direction);
    
    if (!task || !inputModality || !outputModality || !from || !to) {
      console.error("[AssignmentExerciseBuilder.buildExerciseForItem] Invalid exercise config:", {
        task, inputModality, outputModality, from, to,
        text: item.studyLanguageText?.substring(0, 30)
      });
      return null;
    }

    const isWord = item.itemType === "word";
    const method = this.getExerciseMethod(task, isWord);
    if (!method) {
      console.error("[AssignmentExerciseBuilder.buildExerciseForItem] No method found for task:", task);
      return null;
    }

    try {
      const exercise = await method(item, vocabularyItems, inputModality, outputModality, from, to, session_id);
      if (exercise) {
        console.log("[AssignmentExerciseBuilder.buildExerciseForItem] Successfully built exercise:", {
          task: exercise.task,
          hasQuestion: !!exercise.question,
          hasAudio: !!exercise.question?.audio,
          hasAnswerOptions: !!exercise.question?.answerOptions
        });
      } else {
        console.warn("[AssignmentExerciseBuilder.buildExerciseForItem] Method returned null for:", {
          task, text: item.studyLanguageText?.substring(0, 30)
        });
      }
      return exercise;
    } catch (error) {
      console.error("[AssignmentExerciseBuilder.buildExerciseForItem] Error building exercise:", error);
      return null;
    }
  }

  determineFromTo(task, direction) {
    if (task === "repeatWord" || task === "repeatSentence") {
      return { from: "foreign", to: "foreign" };
    }
    if (task === "translateWord" || task === "translateSentence") {
      if (direction === "uiToStudy") {
        return { from: "native", to: "foreign" };
      }
      return { from: "foreign", to: "native" };
    }
    return { from: "native", to: "foreign" };
  }

  getExerciseMethod(task, isWord) {
    const methods = {
      translateWord: this.translateWordExercise.bind(this),
      translateSentence: this.translateSentenceExercise.bind(this),
      repeatWord: this.repeatWordExercise.bind(this),
      repeatSentence: this.repeatSentenceExercise.bind(this),
      cloze: this.clozeExercise.bind(this),
      wordMatching: this.wordMatchingExercise.bind(this),
      sentenceMatching: this.sentenceMatchingExercise.bind(this),
    };
    return methods[task] || null;
  }

  async translateWordExercise(item, vocabularyItems, inputModality, outputModality, from, to, session_id) {
    const validConfigs = [
      { from: "foreign", input: "audio", to: "native", output: "choices" },
      { from: "foreign", input: "text", to: "native", output: "choices" },
      { from: "native", input: "text", to: "foreign", output: "choices" },
      { from: "foreign", input: "audio", to: "native", output: "blocks" },
      { from: "foreign", input: "text", to: "native", output: "blocks" },
      { from: "native", input: "text", to: "foreign", output: "blocks" },
      { from: "native", input: "text", to: "foreign", output: "keyboard" },
      { from: "native", input: "text", to: "foreign", output: "audio" },
    ];
    return this.buildTranslationExercise(item, vocabularyItems, inputModality, outputModality, from, to, session_id, "translateWord", validConfigs);
  }

  async translateSentenceExercise(item, vocabularyItems, inputModality, outputModality, from, to, session_id) {
    const validConfigs = [
      { from: "foreign", input: "audio", to: "native", output: "choices" },
      { from: "foreign", input: "text", to: "native", output: "choices" },
      { from: "native", input: "text", to: "foreign", output: "choices" },
      { from: "native", input: "text", to: "foreign", output: "blocks" },
      { from: "native", input: "text", to: "foreign", output: "keyboard" },
      { from: "native", input: "text", to: "foreign", output: "audio" },
    ];
    return this.buildTranslationExercise(item, vocabularyItems, inputModality, outputModality, from, to, session_id, "translateSentence", validConfigs);
  }

  async buildTranslationExercise(item, vocabularyItems, inputModality, outputModality, from, to, session_id, task, validConfigs) {
    console.log(`[AssignmentExerciseBuilder.buildTranslationExercise] Building ${task} exercise`);
    
    const currentConfig = { from, input: inputModality, to, output: outputModality };
    const isValid = validConfigs.some((c) =>
      c.from === from && c.input === inputModality && c.to === to && c.output === outputModality
    );

    if (!isValid) {
      console.error(`[AssignmentExerciseBuilder.buildTranslationExercise] Invalid config for ${task}:`, currentConfig);
      return null;
    }

    const questionText = from === "foreign" ? item.studyLanguageText : item.translationText;
    const solution = to === "foreign" ? item.studyLanguageText : item.translationText;
    const audioUrl = from === "foreign" ? item.studyLanguageAudio : item.translationAudio;
    const audioBase64 = await this.fetchAudioAsBase64(audioUrl);

    const exercise = {
      task,
      inputModality,
      outputModality,
      vocabularyItemId: item._id,
      question: {
        text: questionText,
        audio: audioBase64,
        solution,
        translation: item.translationText,
        answerOptions: null,
      },
      exercise_session_id: session_id,
    };

    if (outputModality === "choices" || outputModality === "blocks") {
      console.log(`[AssignmentExerciseBuilder.buildTranslationExercise] Generating answer options for ${task}`);
      exercise.question.answerOptions = await this.generateAnswerOptions(exercise, vocabularyItems);
      console.log(`[AssignmentExerciseBuilder.buildTranslationExercise] Generated ${exercise.question.answerOptions?.length} answer options`);
    }

    return exercise;
  }

  async repeatWordExercise(item, vocabularyItems, inputModality, outputModality, from, to, session_id) {
    const validConfigs = [
      { from: "foreign", input: "audio", to: "foreign", output: "choices" },
      { from: "foreign", input: "audio", to: "foreign", output: "keyboard" },
      { from: "foreign", input: "audio", to: "foreign", output: "audio" },
      { from: "foreign", input: "text", to: "foreign", output: "audio" },
    ];
    return this.buildRepeatExercise(item, vocabularyItems, inputModality, outputModality, from, to, session_id, "repeatWord", validConfigs);
  }

  async repeatSentenceExercise(item, vocabularyItems, inputModality, outputModality, from, to, session_id) {
    const validConfigs = [
      { from: "foreign", input: "audio", to: "foreign", output: "choices" },
      { from: "foreign", input: "audio", to: "foreign", output: "blocks" },
      { from: "foreign", input: "audio", to: "foreign", output: "keyboard" },
      { from: "foreign", input: "audio", to: "foreign", output: "audio" },
      { from: "foreign", input: "text", to: "foreign", output: "audio" },
    ];
    return this.buildRepeatExercise(item, vocabularyItems, inputModality, outputModality, from, to, session_id, "repeatSentence", validConfigs);
  }

  async buildRepeatExercise(item, vocabularyItems, inputModality, outputModality, from, to, session_id, task, validConfigs) {
    const currentConfig = { from, input: inputModality, to, output: outputModality };
    const isValid = validConfigs.some((c) =>
      c.from === from && c.input === inputModality && c.to === to && c.output === outputModality
    );

    if (!isValid) {
      console.error("Invalid repeat config:", currentConfig);
      return null;
    }

    const questionText = item.studyLanguageText;
    const solution = item.studyLanguageText;
    const audioUrl = item.studyLanguageAudio;
    const audioBase64 = await this.fetchAudioAsBase64(audioUrl);

    const exercise = {
      task,
      inputModality,
      outputModality,
      vocabularyItemId: item._id,
      question: {
        text: questionText,
        audio: audioBase64,
        solution,
        translation: item.translationText,
        answerOptions: null,
      },
      exercise_session_id: session_id,
    };

    if (outputModality === "choices" || outputModality === "blocks") {
      exercise.question.answerOptions = await this.generateAnswerOptions(exercise, vocabularyItems);
    }

    return exercise;
  }

  async clozeExercise(item, vocabularyItems, inputModality, outputModality, from, to, session_id) {
    if (item.itemType !== "sentence") {
      return null; // Cloze only works with sentences
    }

    const sentence = item.studyLanguageText;
    const words = sentence.split(" ");
    
    if (words.length < 3) {
      return null; // Need at least 3 words
    }

    // Remove a word from the middle
    const blankIndex = Math.floor(words.length / 2);
    const solution = words[blankIndex];
    const beforeBlank = words.slice(0, blankIndex).join(" ");
    const afterBlank = words.slice(blankIndex + 1).join(" ");

    const exercise = {
      task: "cloze",
      inputModality: "text",
      outputModality,
      vocabularyItemId: item._id,
      question: {
        beforeBlank,
        afterBlank,
        solution,
        translation: item.translationText,
        answerOptions: null,
      },
      exercise_session_id: session_id,
    };

    if (outputModality === "choices") {
      exercise.question.answerOptions = await this.generateAnswerOptions(exercise, vocabularyItems);
    }

    return exercise;
  }

  async wordMatchingExercise(item, vocabularyItems, inputModality, outputModality, from, to, session_id) {
    // Select 4-6 random words including the current one
    const wordItems = vocabularyItems.filter(v => v.itemType === "word");
    const selectedItems = this.selectRandomItems(wordItems, 5);
    
    if (!selectedItems.find(i => i._id.toString() === item._id.toString())) {
      selectedItems[0] = item;
    }

    const matchingPairs = selectedItems.map(i => ({
      text: i.studyLanguageText,
      solution: i.translationText,
      audio: null,
      translation: i.translationText,
    }));

    return {
      task: "wordMatching",
      inputModality: "text",
      outputModality: "matching",
      vocabularyItemId: item._id,
      question: this.shuffleArray(matchingPairs),
      exercise_session_id: session_id,
    };
  }

  async sentenceMatchingExercise(item, vocabularyItems, inputModality, outputModality, from, to, session_id) {
    // Select 3-4 random sentences including the current one
    const sentenceItems = vocabularyItems.filter(v => v.itemType === "sentence");
    const selectedItems = this.selectRandomItems(sentenceItems, 4);
    
    if (!selectedItems.find(i => i._id.toString() === item._id.toString())) {
      selectedItems[0] = item;
    }

    const matchingPairs = selectedItems.map(i => ({
      text: i.studyLanguageText,
      solution: i.translationText,
      audio: null,
      translation: i.translationText,
    }));

    return {
      task: "sentenceMatching",
      inputModality: "text",
      outputModality: "matching",
      vocabularyItemId: item._id,
      question: this.shuffleArray(matchingPairs),
      exercise_session_id: session_id,
    };
  }

  // Utility function to shuffle arrays
  shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  // Utility function to select random items
  selectRandomItems(array, count) {
    const shuffled = this.shuffleArray(array);
    return shuffled.slice(0, Math.min(count, array.length));
  }

  async generateAnswerOptions(exercise, vocabularyItems) {
    console.log("[AssignmentExerciseBuilder.generateAnswerOptions] Calling LLM for answer options");
    try {
      const options = await generateAnswerOptions(exercise, {
        configurable: {
          uiLanguage: this.uiLanguage,
          studyLanguage: this.studyLanguage,
          userId: this.user_id
        }
      });
      console.log("[AssignmentExerciseBuilder.generateAnswerOptions] LLM returned", options?.length, "options");
      return options;
    } catch (error) {
      console.error("[AssignmentExerciseBuilder.generateAnswerOptions] Error, using fallback:", error.message);
      return this.fallbackAnswerOptions(exercise, vocabularyItems);
    }
  }

  fallbackAnswerOptions(exercise, vocabularyItems) {
    const solution = exercise.question.solution;
    const isWord = vocabularyItems.find(v => v._id.toString() === exercise.vocabularyItemId?.toString())?.itemType === "word";
    
    const pool = vocabularyItems.filter(v => 
      v.itemType === (isWord ? "word" : "sentence") && 
      v.studyLanguageText !== solution
    );
    
    const distractors = this.selectRandomItems(pool, 3).map(v => ({ text: v.studyLanguageText }));
    const allOptions = [...distractors, { text: solution }];
    return this.shuffleArray(allOptions);
  }
}

export default AssignmentExerciseBuilder;
