// C:\Users\was\Documents\Projects\LanguageTeacherMobileBackend\app\services\exerciseBuilderNew.js
import BotService from "./botService.js";
import Exercise from "../models/exerciseModel.js"; // Ensure this model exists
import pLimit from 'p-limit';
import generateAnswerOptions from "./tutor/nodes/generateAnswerOptions.js";
import generateWordExercises from "./tutor/nodes/generateWordExercises.js";
import generateSentenceExercises from "./tutor/nodes/generateSentenceExercises.js";

class ExerciseBuilderNew {
  constructor(uiLanguage, studyLanguage, options = {}) {
    this.uiLanguage = uiLanguage;
    this.studyLanguage = studyLanguage;
    this.user_id = options.user_id;
    this.botService = new BotService(uiLanguage, studyLanguage);
  }

  async buildExercises(corpusItems, config = {}) {
    let { tasks = [], inputModalities = [], outputModalities = [] } = config;

    // Ensure tasks, inputModalities, and outputModalities are arrays
    tasks = Array.isArray(tasks) ? tasks : typeof tasks === "string" ? JSON.parse(tasks) : [];
    inputModalities = Array.isArray(inputModalities) ? inputModalities : typeof inputModalities === "string" ? JSON.parse(inputModalities) : [];
    outputModalities = Array.isArray(outputModalities) ? outputModalities : typeof outputModalities === "string" ? JSON.parse(outputModalities) : [];

    const exercise_session_id = `session-${Date.now()}`;
    const limit = pLimit(5); // Limit to 5 concurrent builds

    const hasExplicitConfig =
      tasks.length > 0 && inputModalities.length > 0 && outputModalities.length > 0;

    let itemsWithConfig;
    if (hasExplicitConfig) {
      // Use provided configuration
      itemsWithConfig = corpusItems.map((item) => ({
        ...item,
        task: tasks[0],
        inputModality: inputModalities[0],
        outputModality: outputModalities[0],
        // from: this.studyLanguage === item.study_language ? "foreign" : "native",
        // to: this.studyLanguage === item.study_language ? "foreign" : "native",
        difficulty: "intermediate", // Default difficulty
      }));
    } else {
      // Generate configurations using AI
      itemsWithConfig = await this.generateExerciseConfigs(corpusItems);
    }

    // Build exercises for each item
    const exercisePromises = itemsWithConfig.map((item) =>
      limit(() => this.buildExerciseForItem(item, corpusItems, exercise_session_id))
    );

    const exercisesArrays = await Promise.all(exercisePromises);
    return exercisesArrays.flat().filter(Boolean);
  }

  async generateExerciseConfigs(corpusItems) {
    // Separate words and sentences based on context.type
    const wordItems = corpusItems.filter((item) => item.corpusData?.context?.type === "word");
    const sentenceItems = corpusItems.filter((item) => item.corpusData?.context?.type !== "word");
  
    // Map to the format expected by your generate functions
    const wordData = wordItems.map((item) => ({
      user_corpus_id: item._id,
      study_vocabulary: item.content.text,
      ui_vocabulary: item.translations[item.selectedTranslations[0]]?.text || "",
      is_sentence: false,
    }));
  
    const sentenceData = sentenceItems.map((item) => ({
      user_corpus_id: item._id,
      study_vocabulary: item.content.text,
      ui_vocabulary: item.translations[item.selectedTranslations[0]]?.text || "",
      is_sentence: true,
    }));
  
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
  
    const allConfigs = [...wordConfigs, ...sentenceConfigs];
  
    // Merge configs back into original items
    return corpusItems.map((item) => {
      const config = allConfigs.find((c) => c.user_corpus_id === item._id) || {
        difficulty: "intermediate",
        task: item.context.type === "word" ? "translateWord" : "translateSentence",
        from: "foreign",
        inputModality: "text",
        to: "native",
        outputModality: "choices",
      };
      return { ...item, ...config };
    });
  }

  async buildExerciseForItem(item, corpusItems, session_id) {
    const { task, inputModality, outputModality } = item;
    const direction = "uiToStudy"; // Default direction. TODO: Implement direction logic somewhere else
    const { from, to } = this.determineFromTo(task, direction);
    if (!task || !inputModality || !outputModality || !from || !to) {
      console.error(`Missing configuration for item ${item._id}`);
      return null;
    }

    

    // log item

    const isWord = item.context.type === "word";
    const method = this.getExerciseMethod(task, isWord);
    if (!method) {
      console.error(`Unsupported task: ${task} for item ${item._id}`);
      return null;
    }

    return method(item, corpusItems, inputModality, outputModality, from, to, session_id);
  }


  determineFromTo(task, direction) { 
    // 1) If it's a repeat, we always do from: "foreign", to: "foreign"
    if (task === "repeatWord" || task === "repeatSentence") {
      return { from: "foreign", to: "foreign" };
    }

    // 2) If it's a translate, it might come from a "direction" param
    //    e.g. "uiToStudy" or "studyToUi"
    if (task === "translateWord" || task === "translateSentence") {
      if (direction === "studyToUi") {
        return { from: "foreign", to: "native" };
      }
      // default or if user sets "uiToStudy"
      return { from: "native", to: "foreign" };
    }

    // 3) Otherwise, fallback or some default
    //    E.g. if we haven't fully implemented tasks or direction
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

  async translateWordExercise(item, corpusItems, inputModality, outputModality, from, to, session_id) {
    const validConfigs = [
      { from: "foreign", input: "audio", to: "native", output: "choices" },
      { from: "foreign", input: "text", to: "native", output: "choices" },
      { from: "native", input: "text", to: "foreign", output: "choices" },
      { from: "foreign", input: "audio", to: "native", output: "blocks" },
      { from: "foreign", input: "text", to: "native", output: "blocks" },
      { from: "native", input: "text", to: "foreign", output: "blocks" },
      { from: "native", input: "text", to: "foreign", output: "text" },
      { from: "native", input: "text", to: "foreign", output: "audio" },
      // Add more as needed
    ];
    return this.buildTranslationExercise(item, corpusItems, inputModality, outputModality, from, to, session_id, "translateWord", validConfigs);
  }

  async translateSentenceExercise(item, corpusItems, inputModality, outputModality, from, to, session_id) {
    const validConfigs = [
      { from: "foreign", input: "audio", to: "native", output: "choices" },
      { from: "foreign", input: "text", to: "native", output: "choices" },
      { from: "native", input: "text", to: "foreign", output: "choices" },
      { from: "native", input: "text", to: "foreign", output: "blocks" },
      { from: "native", input: "text", to: "foreign", output: "blocks" },
      { from: "native", input: "text", to: "foreign", output: "blocks" },
      
      { from: "native", input: "text", to: "foreign", output: "keyboard" },
      { from: "native", input: "text", to: "foreign", output: "audio" },
      // Add more as needed
    ];
    return this.buildTranslationExercise(item, corpusItems, inputModality, outputModality, from, to, session_id, "translateSentence", validConfigs);
  }

  async buildTranslationExercise(item, corpusItems, inputModality, outputModality, from, to, session_id, task, validConfigs) {
    const currentConfig = { from, input: inputModality, to, output: outputModality };
    const isValid = validConfigs.some((c) => 
      c.from === from && c.input === inputModality && c.to === to && c.output === outputModality
    );

    if (!isValid) {
      console.error(`Invalid config for ${task}:`, currentConfig);
      return null;
    }

    const questionText = from === "foreign" ? item.content.text : item.translations[item.selectedTranslations[0]].text;
    const solution = to === "foreign" ? item.content.text : item.translations[item.selectedTranslations[0]].text;
    const audio = from === "foreign" ? item.content.audio_url : item.translations[item.selectedTranslations[0]].audio_url;

    const exercise = {
      task,
      inputModality,
      outputModality,
      question: {
        text: questionText,
        audio,
        solution,
        translation: item.translations[item.selectedTranslations[0]].text,
        answerOptions: null,
      },
      exercise_session_id: session_id,
    };

    if (outputModality === "choices" || outputModality === "blocks") {
      exercise.question.answerOptions = await this.generateAnswerOptions(exercise, corpusItems);
    }

    return exercise;
  }

  async repeatWordExercise(item, corpusItems, inputModality, outputModality, from, to, session_id) {
    const validConfigs = [
      { from: "foreign", input: "audio", to: "foreign", output: "choices" },
      { from: "foreign", input: "audio", to: "foreign", output: "blocks" },
      { from: "foreign", input: "audio", to: "foreign", output: "text"    }, // 'text' can correspond to letters/keyboard in practice
      { from: "foreign", input: "audio", to: "foreign", output: "keyboard" },
      { from: "foreign", input: "audio", to: "foreign", output: "audio"  }, // speaking
      { from: "foreign", input: "text",  to: "foreign", output: "audio"  }, // speaking
      // Add more as needed
    ];
    return this.buildRepeatExercise(item, corpusItems, inputModality, outputModality, from, to, session_id, "repeatWord", validConfigs);
  }

  async repeatSentenceExercise(item, corpusItems, inputModality, outputModality, from, to, session_id) {
    const validConfigs = [
      { from: "foreign", input: "audio", to: "foreign", output: "choices" },
      { from: "foreign", input: "audio", to: "foreign", output: "blocks" },
      { from: "foreign", input: "audio", to: "foreign", output: "text" },
      { from: "foreign", input: "audio", to: "foreign", output: "keyboard" },
      { from: "foreign", input: "audio", to: "foreign", output: "audio" },
      { from: "foreign", input: "text",  to: "foreign", output: "audio" },
      { from: 'foreign', input: 'text', to: 'foreign', output: 'keyboard' }
      // Add more as needed
    ];
    return this.buildRepeatExercise(item, corpusItems, inputModality, outputModality, from, to, session_id, "repeatSentence", validConfigs);
  }

  async buildRepeatExercise(item, corpusItems, inputModality, outputModality, from, to, session_id, task, validConfigs) {
    const currentConfig = { from, input: inputModality, to, output: outputModality };
    const isValid = validConfigs.some((c) => 
      c.from === from && c.input === inputModality && c.to === to && c.output === outputModality
    );

    if (!isValid) {
      console.error(`Invalid config for ${task}:`, currentConfig);
      return null;
    }

    const questionText = item.content.text;
    const audio = item.content.audio_url;

    const exercise = {
      task,
      inputModality,
      outputModality,
      question: {
        text: questionText,
        audio,
        solution: questionText,
        translation: item.translations[item.selectedTranslations[0]].text,
        answerOptions: null,
      },
      exercise_session_id: session_id,
    };

    if (outputModality === "choices" || outputModality === "blocks") {
      exercise.question.answerOptions = await this.generateAnswerOptions(exercise, corpusItems);
    }

    return exercise;
  }






  async clozeExercise(item, corpusItems, inputModality, outputModality, from, to, session_id) {
    // Implement cloze logic if needed
    console.error("Cloze exercise not implemented yet");
    return null;
  }

  async wordMatchingExercise(item, corpusItems, inputModality, outputModality, session_id) {
    // Implement matching logic if needed
    console.error("Word matching exercise not implemented yet");
    return null;
  }

  async sentenceMatchingExercise(item, corpusItems, inputModality, outputModality, session_id) {
    // Implement matching logic if needed
    console.error("Sentence matching exercise not implemented yet");
    return null;
  }





  async generateAnswerOptions(exercise, corpusItems) {
    try {
      const options = await generateAnswerOptions(exercise, {
        uiLanguage: this.uiLanguage,
        studyLanguage: this.studyLanguage,
      });
      if (!options || !Array.isArray(options) || options.length === 0) {
        return this.fallbackAnswerOptions(exercise, corpusItems);
      }
      return options;
    } catch (err) {
      console.error("Error generating answer options:", err);
      return this.fallbackAnswerOptions(exercise, corpusItems);
    }
  }

  fallbackAnswerOptions(exercise, corpusItems) {
    const solution = exercise.question.solution;
    const distractors = corpusItems
      .filter((item) => item.content.text !== solution)
      .map((item) => item.content.text)
      .slice(0, 3);
    return shuffleArray([...distractors, solution].map((text) => ({ text })));
  }
}

function shuffleArray(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

export default ExerciseBuilderNew;