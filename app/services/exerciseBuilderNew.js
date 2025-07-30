// C:\Users\was\Documents\Projects\LanguageTeacherMobileBackend\app\services\exerciseBuilderNew.js
import BotService from "./botService.js";
import Exercise from "../models/exerciseModel.js"; // Ensure this model exists
import pLimit from 'p-limit';
import generateAnswerOptions from "./tutor/nodes/generateAnswerOptionsNew.js";
import generateWordExercises from "./tutor/nodes/generateWordExercisesNew.js";
import generateSentenceExercises from "./tutor/nodes/generateSentenceExercisesNew.js";
import generateClozeGame from "./tutor/nodes/clozeGameGenerator.js";
import axios from 'axios'; // Add axios for HTTP requests

class ExerciseBuilderNew {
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
      const response = await axios.get(audioUrl, { responseType: 'arraybuffer' });
      const base64Audio = Buffer.from(response.data).toString('base64');
      return `data:audio/wav;base64,${base64Audio}`; // Adjust MIME type if needed (e.g., audio/mpeg for MP3)
    } catch (error) {
      console.error(`Failed to fetch audio from ${audioUrl}:`, error.message);
      return null; // Return null if fetching fails
    }
  }

  async buildExercises(corpusItems, config = {}) {
    let { tasks = [], inputModalities = [], outputModalities = [] } = config;

    tasks = Array.isArray(tasks) ? tasks : typeof tasks === "string" ? JSON.parse(tasks) : [];
    inputModalities = Array.isArray(inputModalities) ? inputModalities : typeof inputModalities === "string" ? JSON.parse(inputModalities) : [];
    outputModalities = Array.isArray(outputModalities) ? outputModalities : typeof outputModalities === "string" ? JSON.parse(outputModalities) : [];

    const exercise_session_id = `session-${Date.now()}`;
    const limit = pLimit(5); // Limit to 5 concurrent builds

    const hasExplicitConfig =
      tasks.length > 0 && inputModalities.length > 0 && outputModalities.length > 0;

    let itemsWithConfig;
    if (hasExplicitConfig) {
      itemsWithConfig = corpusItems.map((item) => ({
        ...item,
        task: tasks[0],
        inputModality: inputModalities[0],
        outputModality: outputModalities[0],
        difficulty: "intermediate", // Default difficulty
      }));
    } else {
      itemsWithConfig = await this.generateExerciseConfigs(corpusItems);
    }

    const exercisePromises = itemsWithConfig.map((item) =>
      limit(() => this.buildExerciseForItem(item, corpusItems, exercise_session_id))
    );

    const exercisesArrays = await Promise.all(exercisePromises);
    return exercisesArrays.flat().filter(Boolean);
  }

  async generateExerciseConfigs(corpusItems) {
    const wordItems = corpusItems.filter((item) => item.context?.type === "word");
    const sentenceItems = corpusItems.filter((item) => item.context?.type !== "word");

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
    const direction = "uiToStudy"; // Default direction
    const { from, to } = this.determineFromTo(task, direction);
    if (!task || !inputModality || !outputModality || !from || !to) {
      console.error(`Missing configuration for item ${item._id}`);
      return null;
    }

    const isWord = item.context.type === "word";
    const method = this.getExerciseMethod(task, isWord);
    if (!method) {
      console.error(`Unsupported task: ${task} for item ${item._id}`);
      return null;
    }

    return method(item, corpusItems, inputModality, outputModality, from, to, session_id);
  }

  determineFromTo(task, direction) {
    if (task === "repeatWord" || task === "repeatSentence") {
      return { from: "foreign", to: "foreign" };
    }
    if (task === "translateWord" || task === "translateSentence") {
      if (direction === "studyToUi") {
        return { from: "foreign", to: "native" };
      }
      return { from: "native", to: "foreign" };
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
    ];
    return this.buildTranslationExercise(item, corpusItems, inputModality, outputModality, from, to, session_id, "translateWord", validConfigs);
  }

  async translateSentenceExercise(item, corpusItems, inputModality, outputModality, from, to, session_id) {
    const validConfigs = [
      { from: "foreign", input: "audio", to: "native", output: "choices" },
      { from: "foreign", input: "text", to: "native", output: "choices" },
      { from: "native", input: "text", to: "foreign", output: "choices" },
      { from: "native", input: "text", to: "foreign", output: "blocks" },
      { from: "native", input: "text", to: "foreign", output: "keyboard" },
      { from: "native", input: "text", to: "foreign", output: "audio" },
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
    const audioUrl = from === "foreign" ? item.content.audio_url : item.translations[item.selectedTranslations[0]].audio_url;
    const audioBase64 = await this.fetchAudioAsBase64(audioUrl);

    const exercise = {
      task,
      inputModality,
      outputModality,
      question: {
        text: questionText,
        audio: audioBase64,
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
      { from: "foreign", input: "audio", to: "foreign", output: "text" },
      { from: "foreign", input: "audio", to: "foreign", output: "keyboard" },
      { from: "foreign", input: "audio", to: "foreign", output: "audio" },
      { from: "foreign", input: "text", to: "foreign", output: "audio" },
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
      { from: "foreign", input: "text", to: "foreign", output: "audio" },
      { from: "foreign", input: "text", to: "foreign", output: "keyboard" },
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
    const audioUrl = item.content.audio_url;
    const audioBase64 = await this.fetchAudioAsBase64(audioUrl);

    const exercise = {
      task,
      inputModality,
      outputModality,
      question: {
        text: questionText,
        audio: audioBase64,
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

  // clozeExercise remains unchanged as it already matches QuestionSchema
  async clozeExercise(item, corpusItems, inputModality, outputModality, from, to, session_id) {
    from = "foreign";
    to = "foreign";
    const validConfigs = [
      { from: "foreign", input: "cloze", to: "foreign", output: "choices" },
      { from: "foreign", input: "cloze", to: "foreign", output: "keyboard" },
      { from: "foreign", input: "cloze", to: "foreign", output: "blocks" },
    ];

    const currentConfig = { from, input: inputModality, to, output: outputModality };
    const isValid = validConfigs.some(
      (c) => c.from === from && c.input === inputModality && c.to === to && c.output === outputModality
    );

    if (!isValid) {
      console.error("Invalid config for cloze:", currentConfig);
      return null;
    }

    try {
      const clozeResult = await generateClozeGame(
        {
          user_corpus_id: item._id,
          study_vocabulary: item.content.text,
          ui_vocabulary: item.translations[item.selectedTranslations[0]]?.text || "",
          is_sentence: item.context?.type !== "word",
        },
        {
          configurable: {
            uiLanguage: this.uiLanguage,
            studyLanguage: this.studyLanguage,
            userId: this.user_id,
          },
        }
      );

      if (
        !clozeResult ||
        typeof clozeResult.beforeBlank !== "string" ||
        typeof clozeResult.afterBlank !== "string" ||
        !Array.isArray(clozeResult.answerOptions) ||
        !clozeResult.answerOptions.length ||
        !clozeResult.solution
      ) {
        throw new Error("clozeResult is missing required fields");
      }

      const exercise = {
        task: "cloze",
        inputModality,
        outputModality,
        question: {
          text: item.content.text,
          beforeBlank: clozeResult.beforeBlank,
          afterBlank: clozeResult.afterBlank,
          audio: await this.fetchAudioAsBase64(item.content.audio_url),
          solution: clozeResult.solution,
          translation: item.translations[item.selectedTranslations[0]]?.text || "",
          answerOptions: clozeResult.answerOptions,
        },
        exercise_session_id: session_id,
      };

      return exercise;
    } catch (err) {
      console.error("LLM-based cloze generation failed, using fallback:", err);

      const randomWordOptions = corpusItems
        .flatMap((ci) => (ci.context?.type === "word" ? [ci.content.text] : ci.content.text.split(" ")))
        .filter((word) => word !== item.content.text);

      const sentence = item.content.text;
      const words = sentence.split(" ");
      const randomIndex = Math.floor(Math.random() * words.length);
      const solution = words[randomIndex];

      let beforeBlank = words.slice(0, randomIndex).join(" ");
      let afterBlank = words.slice(randomIndex + 1).join(" ");
      if (beforeBlank) beforeBlank += " ";
      if (afterBlank) afterBlank = " " + afterBlank;

      const distractors = this.selectRandomItems(randomWordOptions, 2).filter(
        (word) => word !== solution
      );
      const answerOptions = shuffleArray([...distractors.map((d) => ({ text: d })), { text: solution }]);

      const exercise = {
        task: "cloze",
        inputModality,
        outputModality,
        question: {
          text: sentence,
          beforeBlank,
          afterBlank,
          audio: await this.fetchAudioAsBase64(item.content.audio_url),
          solution,
          translation: item.translations[item.selectedTranslations[0]]?.text || "",
          answerOptions,
        },
        exercise_session_id: session_id,
      };

      return exercise;
    }
  }


  async wordMatchingExercise(item, corpusItems, inputModality, outputModality, from, to, session_id) {
    inputModality = "matching";
    outputModality = "matching";
    const validConfigs = [
      { from: "foreign", input: "matching", to: "native", output: "matching" },
      { from: "native", input: "matching", to: "foreign", output: "matching" },
    ];

    const currentConfig = { from, input: inputModality, to, output: outputModality };
    const isValid = validConfigs.some(
      (c) => c.from === from && c.input === inputModality && c.to === to && c.output === outputModality
    );

    if (!isValid) {
      console.error("Invalid config for wordMatching:", currentConfig);
      return null;
    }

    const words = corpusItems.filter((ci) => ci.context?.type === "word");
    const selectedWords = this.selectRandomItems(words, 3);

    const questionItems = await Promise.all(
      selectedWords.map(async (word) => ({
        text: word.content.text,
        solution: word.translations[word.selectedTranslations[0]]?.text || "",
        audio: await this.fetchAudioAsBase64(word.content.audio_url),
      }))
    );

    const exercise = {
      task: "wordMatching",
      inputModality, // "matching"
      outputModality, // "matching"
      question: questionItems, // Array of { text, solution, audio }
      exercise_session_id: session_id,
    };

    return exercise;
  }

  async sentenceMatchingExercise(item, corpusItems, inputModality, outputModality, from, to, session_id) {
    inputModality = "matching";
    outputModality = "matching";
    const validConfigs = [
      { from: "foreign", input: "matching", to: "native", output: "matching" },
      { from: "native", input: "matching", to: "foreign", output: "matching" },
    ];

    const currentConfig = { from, input: inputModality, to, output: outputModality };
    const isValid = validConfigs.some(
      (c) => c.from === from && c.input === inputModality && c.to === to && c.output === outputModality
    );

    if (!isValid) {
      console.error("Invalid config for sentenceMatching:", currentConfig);
      return null;
    }

    const sentences = corpusItems.filter((ci) => ci.context?.type !== "word");
    const selectedSentences = this.selectRandomItems(sentences, 3);

    const questionItems = await Promise.all(
      selectedSentences.map(async (sentence) => ({
        text: sentence.content.text,
        solution: sentence.translations[sentence.selectedTranslations[0]]?.text || "",
        audio: await this.fetchAudioAsBase64(sentence.content.audio_url),
      }))
    );

    const exercise = {
      task: "sentenceMatching",
      inputModality, // "matching"
      outputModality, // "matching"
      question: questionItems, // Array of { text, solution, audio }
      exercise_session_id: session_id,
    };

    return exercise;
  }

  // Utility function to shuffle arrays
  shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  
  // Utility function (add this below shuffleArray if not already present)
  selectRandomItems(array, count) {
    const shuffled = shuffleArray([...array]);
    return shuffled.slice(0, Math.min(count, array.length));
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