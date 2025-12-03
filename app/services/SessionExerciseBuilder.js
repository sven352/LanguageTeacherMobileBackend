/**
 * SessionExerciseBuilder
 * 
 * Creates exercises for practice sessions WITHOUT requiring LLM calls.
 * Uses the exercise scoring system to select optimal exercise types
 * based on student proficiency and progress.
 */

import { getBestExerciseForItem } from '../utils/exerciseScoring.js';
import { 
  buildProficiencyProfile, 
  determineVocabItemStage 
} from '../utils/exerciseScoringIntegration.js';
import axios from 'axios';

class SessionExerciseBuilder {
  constructor(studyLanguage, knownLanguage, options = {}) {
    this.studyLanguage = studyLanguage;
    this.knownLanguage = knownLanguage;
    this.userId = options.userId;
    this.skillWeights = options.skillWeights || {};
    this.studentSkillPrefs = options.studentSkillPrefs || {};
  }

  /**
   * Build exercises for selected vocabulary items using scoring system
   * 
   * @param {Array} vocabularyItems - Array of vocabulary items from assignment
   * @param {Object} studentProgress - StudentAssignmentProgress document
   * @returns {Promise<Array>} Array of exercise objects
   */
  async buildExercises(vocabularyItems, studentProgress = null) {
    console.log('[SessionExerciseBuilder] Building exercises for', vocabularyItems.length, 'items');

    if (!vocabularyItems || vocabularyItems.length === 0) {
      throw new Error('No vocabulary items provided');
    }

    const sessionId = `session-${Date.now()}`;

    const exercises = [];

    for (const vocabItem of vocabularyItems) {
      try {
        // Get proficiency profile for this item
        const proficiency = this.getProficiencyForItem(vocabItem._id, studentProgress);
        
        // Get vocab progress to determine stage for THIS specific item
        const vocabProgress = studentProgress?.vocabularyProgress?.find(
          vp => vp.vocabularyItemId.toString() === vocabItem._id.toString()
        ) || null;
        
        // Determine stage for this specific vocabulary item
        const currentStage = determineVocabItemStage(vocabProgress);
        
        // Get best exercise type using scoring system
        const { bestExercise } = getBestExerciseForItem({
          proficiency,
          currentStage,
          skillWeights: this.skillWeights,
          studentSkillPrefs: this.studentSkillPrefs
        });

        console.log(`[SessionExerciseBuilder] Item "${vocabItem.studyLanguageText}" (stage ${currentStage}) -> ${bestExercise}`);

        // Build the exercise
        const exercise = await this.buildExerciseForType(
          bestExercise,
          vocabItem,
          vocabularyItems,
          sessionId
        );

        if (exercise) {
          exercises.push(exercise);
        }
      } catch (error) {
        console.error(`[SessionExerciseBuilder] Error building exercise for item ${vocabItem._id}:`, error);
        // Continue with other items
      }
    }

    console.log(`[SessionExerciseBuilder] Successfully built ${exercises.length} exercises`);
    return exercises;
  }

  /**
   * Get proficiency profile for a vocabulary item from progress data
   */
  getProficiencyForItem(vocabularyItemId, studentProgress) {
    if (!studentProgress || !studentProgress.vocabularyProgress) {
      // No progress data - return beginner proficiency
      return {
        meaning: 0,
        recall: 0,
        listen: 0,
        read: 0,
        speak: 0,
        write: 0
      };
    }

    const vocabProgress = studentProgress.vocabularyProgress.find(
      vp => vp.vocabularyItemId.toString() === vocabularyItemId.toString()
    );

    if (!vocabProgress) {
      // Item not yet practiced
      return {
        meaning: 0,
        recall: 0,
        listen: 0,
        read: 0,
        speak: 0,
        write: 0
      };
    }

    // Use the integration helper to build full proficiency profile
    return buildProficiencyProfile(vocabProgress);
  }

  /**
   * Build exercise based on exercise type
   */
  async buildExerciseForType(exerciseType, vocabItem, allVocabItems, sessionId) {
    const exerciseMap = {
      read_translate: () => this.buildReadTranslate(vocabItem, allVocabItems, sessionId),
      listen_translate: () => this.buildListenTranslate(vocabItem, allVocabItems, sessionId),
      repeat_after_me: () => this.buildRepeatAfterMe(vocabItem, sessionId),
      translate_speak: () => this.buildTranslateSpeak(vocabItem, sessionId),
      read_out_loud: () => this.buildReadOutLoud(vocabItem, sessionId),
      translate_write: () => this.buildTranslateWrite(vocabItem, allVocabItems, sessionId),
      transcribe: () => this.buildTranscribe(vocabItem, allVocabItems, sessionId)
    };

    const builder = exerciseMap[exerciseType];
    if (!builder) {
      console.error(`[SessionExerciseBuilder] Unknown exercise type: ${exerciseType}`);
      return null;
    }

    return await builder();
  }

  /**
   * Read (with audio) and translate
   * Input: Foreign text + audio
   * Output: Native text (multiple choice)
   */
  async buildReadTranslate(vocabItem, allVocabItems, sessionId) {
    const audioBase64 = await this.fetchAudioAsBase64(vocabItem.studyLanguageAudio);
    const answerOptions = this.generateAnswerOptions(
      vocabItem.translationText,
      allVocabItems.map(v => v.translationText)
    );

    return {
      vocabularyItemId: vocabItem._id,
      exercise_session_id: sessionId,
      task: 'translateWord',
      question: {
        text: vocabItem.studyLanguageText,
        audio: audioBase64,
        solution: vocabItem.translationText,
        translation: vocabItem.translationText,
        answerOptions: answerOptions.map(opt => ({ text: opt }))
      },
      inputModality: 'text',
      outputModality: 'choices',
      exerciseType: 'read_translate'
    };
  }

  /**
   * Listen and translate
   * Input: Foreign audio only
   * Output: Native text (multiple choice)
   */
  async buildListenTranslate(vocabItem, allVocabItems, sessionId) {
    const audioBase64 = await this.fetchAudioAsBase64(vocabItem.studyLanguageAudio);
    const answerOptions = this.generateAnswerOptions(
      vocabItem.translationText,
      allVocabItems.map(v => v.translationText)
    );

    return {
      vocabularyItemId: vocabItem._id,
      exercise_session_id: sessionId,
      task: 'translateWord',
      question: {
        text: '', // No text shown
        audio: audioBase64,
        solution: vocabItem.translationText,
        translation: vocabItem.translationText,
        answerOptions: answerOptions.map(opt => ({ text: opt }))
      },
      inputModality: 'audio',
      outputModality: 'choices',
      exerciseType: 'listen_translate'
    };
  }

  /**
   * Repeat after me
   * Input: Foreign audio
   * Output: Foreign audio (speech recognition)
   */
  async buildRepeatAfterMe(vocabItem, sessionId) {
    const audioBase64 = await this.fetchAudioAsBase64(vocabItem.studyLanguageAudio);

    return {
      vocabularyItemId: vocabItem._id,
      exercise_session_id: sessionId,
      task: 'repeatWord',
      question: {
        text: '', // No text shown initially
        audio: audioBase64,
        solution: vocabItem.studyLanguageText,
        translation: vocabItem.translationText
      },
      inputModality: 'audio',
      outputModality: 'audio',
      exerciseType: 'repeat_after_me'
    };
  }

  /**
   * Translate and speak
   * Input: Native text
   * Output: Foreign audio (speech recognition)
   */
  async buildTranslateSpeak(vocabItem, sessionId) {
    return {
      vocabularyItemId: vocabItem._id,
      exercise_session_id: sessionId,
      task: 'translateWord',
      question: {
        text: vocabItem.translationText,
        audio: null,
        solution: vocabItem.studyLanguageText,
        translation: vocabItem.translationText
      },
      inputModality: 'text',
      outputModality: 'audio',
      exerciseType: 'translate_speak'
    };
  }

  /**
   * Read out loud
   * Input: Foreign text (with audio for reference)
   * Output: Foreign audio (speech recognition)
   */
  async buildReadOutLoud(vocabItem, sessionId) {
    const audioBase64 = await this.fetchAudioAsBase64(vocabItem.studyLanguageAudio);

    return {
      vocabularyItemId: vocabItem._id,
      exercise_session_id: sessionId,
      task: 'repeatWord',
      question: {
        text: vocabItem.studyLanguageText,
        audio: audioBase64,
        solution: vocabItem.studyLanguageText,
        translation: vocabItem.translationText
      },
      inputModality: 'text',
      outputModality: 'audio',
      exerciseType: 'read_out_loud'
    };
  }

  /**
   * Translate and write
   * Input: Native text
   * Output: Foreign text (keyboard input)
   */
  async buildTranslateWrite(vocabItem, allVocabItems, sessionId) {
    return {
      vocabularyItemId: vocabItem._id,
      exercise_session_id: sessionId,
      task: 'translateWord',
      question: {
        text: vocabItem.translationText,
        audio: null,
        solution: vocabItem.studyLanguageText,
        translation: vocabItem.translationText
      },
      inputModality: 'text',
      outputModality: 'keyboard',
      exerciseType: 'translate_write'
    };
  }

  /**
   * Transcribe
   * Input: Foreign audio
   * Output: Foreign text (keyboard input)
   */
  async buildTranscribe(vocabItem, allVocabItems, sessionId) {
    const audioBase64 = await this.fetchAudioAsBase64(vocabItem.studyLanguageAudio);

    return {
      vocabularyItemId: vocabItem._id,
      exercise_session_id: sessionId,
      task: 'repeatWord',
      question: {
        text: '', // No text shown
        audio: audioBase64,
        solution: vocabItem.studyLanguageText,
        translation: vocabItem.translationText
      },
      inputModality: 'audio',
      outputModality: 'keyboard',
      exerciseType: 'transcribe'
    };
  }

  /**
   * Build grouped exercises based on skill filter
   * Groups multiple vocab items per exercise type
   * 
   * @param {Array} vocabularyItems - Array of vocabulary items from assignment
   * @param {Object} studentProgress - StudentAssignmentProgress document
   * @param {String} skillFilter - Skill to focus on: 'translating', 'listening', 'reading', 'speaking', 'writing', or 'mixed'
   * @returns {Promise<Array>} Array of exercise objects grouped by type
   */
  async buildGroupedExercises(vocabularyItems, studentProgress = null, skillFilter = 'mixed') {
    console.log('[SessionExerciseBuilder] Building grouped exercises for', vocabularyItems.length, 'items with skill filter:', skillFilter);

    if (!vocabularyItems || vocabularyItems.length === 0) {
      throw new Error('No vocabulary items provided');
    }

    const sessionId = `session-${Date.now()}`;

    // Map skill filter to relevant exercise types based on GAIN_MATRIX
    const skillToExerciseTypes = {
      translating: ['read_translate', 'listen_translate', 'translate_write', 'translate_speak'],
      listening: ['listen_translate', 'repeat_after_me', 'transcribe'],
      reading: ['read_translate', 'read_out_loud'],
      speaking: ['repeat_after_me', 'translate_speak', 'read_out_loud'],
      writing: ['translate_write', 'transcribe'],
      mixed: ['read_translate', 'listen_translate', 'repeat_after_me', 'translate_speak', 'read_out_loud', 'translate_write', 'transcribe']
    };

    const allowedExerciseTypes = skillToExerciseTypes[skillFilter] || skillToExerciseTypes.mixed;
    console.log('[SessionExerciseBuilder] Allowed exercise types for', skillFilter + ':', allowedExerciseTypes);

    // Group vocab items by their best exercise type (filtered by skill)
    const vocabByExerciseType = {};

    for (const vocabItem of vocabularyItems) {
      try {
        // Get proficiency profile for this item
        const proficiency = this.getProficiencyForItem(vocabItem._id, studentProgress);
        
        // Get vocab progress to determine stage for THIS specific item
        const vocabProgress = studentProgress?.vocabularyProgress?.find(
          vp => vp.vocabularyItemId.toString() === vocabItem._id.toString()
        ) || null;
        
        // Determine stage for this specific vocabulary item
        const currentStage = determineVocabItemStage(vocabProgress);
        
        // Get best exercise type using scoring system
        const { bestExercise, allScores } = getBestExerciseForItem({
          proficiency,
          currentStage,
          skillWeights: this.skillWeights,
          studentSkillPrefs: this.studentSkillPrefs
        });

        // If best exercise is not in allowed types, find next best that is
        let selectedExerciseType = bestExercise;
        if (!allowedExerciseTypes.includes(bestExercise)) {
          // Sort all scores and find the highest-scoring allowed exercise type
          const sortedScores = Object.entries(allScores)
            .filter(([type]) => allowedExerciseTypes.includes(type))
            .sort((a, b) => b[1] - a[1]);
          
          if (sortedScores.length > 0) {
            selectedExerciseType = sortedScores[0][0];
          } else {
            // Fallback to first allowed type if no scoring available
            selectedExerciseType = allowedExerciseTypes[0];
          }
        }

        console.log(`[SessionExerciseBuilder] Item "${vocabItem.studyLanguageText}" (stage ${currentStage}) -> ${selectedExerciseType}`);

        // Group by exercise type
        if (!vocabByExerciseType[selectedExerciseType]) {
          vocabByExerciseType[selectedExerciseType] = [];
        }
        vocabByExerciseType[selectedExerciseType].push(vocabItem);
      } catch (error) {
        console.error(`[SessionExerciseBuilder] Error processing item ${vocabItem._id}:`, error);
        // Continue with other items
      }
    }

    // Build exercises grouped by type
    const exercises = [];

    for (const [exerciseType, vocabItems] of Object.entries(vocabByExerciseType)) {
      console.log(`[SessionExerciseBuilder] Building ${vocabItems.length} exercises for type: ${exerciseType}`);
      
      for (const vocabItem of vocabItems) {
        try {
          const exercise = await this.buildExerciseForType(
            exerciseType,
            vocabItem,
            vocabularyItems,
            sessionId
          );

          if (exercise) {
            exercises.push(exercise);
          }
        } catch (error) {
          console.error(`[SessionExerciseBuilder] Error building exercise for item ${vocabItem._id}:`, error);
          // Continue with other items
        }
      }
    }

    console.log(`[SessionExerciseBuilder] Successfully built ${exercises.length} grouped exercises`);
    return exercises;
  }

  /**
   * Fetch audio from URL and convert to base64
   */
  async fetchAudioAsBase64(audioUrl) {
    if (!audioUrl) return null;

    try {
      const response = await axios.get(audioUrl, {
        responseType: 'arraybuffer',
        timeout: 5000
      });
      const base64 = Buffer.from(response.data, 'binary').toString('base64');
      return `data:audio/mpeg;base64,${base64}`;
    } catch (error) {
      console.error('[SessionExerciseBuilder] Error fetching audio:', error.message);
      return null;
    }
  }

  /**
   * Generate answer options for multiple choice
   */
  generateAnswerOptions(correctAnswer, allAnswers) {
    // Remove duplicates and filter out the correct answer
    const otherAnswers = [...new Set(allAnswers)]
      .filter(a => a.toLowerCase().trim() !== correctAnswer.toLowerCase().trim());

    // Shuffle and take 3 random wrong answers
    const shuffled = otherAnswers.sort(() => Math.random() - 0.5);
    const wrongAnswers = shuffled.slice(0, 3);

    // Combine with correct answer and shuffle again
    const options = [correctAnswer, ...wrongAnswers].sort(() => Math.random() - 0.5);

    // Ensure we have at least 2 options
    if (options.length < 2) {
      return [correctAnswer, 'Option 1', 'Option 2', 'Option 3'];
    }

    return options;
  }
}

export default SessionExerciseBuilder;
