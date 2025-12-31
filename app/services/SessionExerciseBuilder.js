/**
 * SessionExerciseBuilder
 * 
 * Creates exercises for practice sessions WITHOUT requiring LLM calls.
 * Uses the exercise scoring system with:
 * - Spaced repetition for item selection
 * - Stage-based gating for exercise types
 * - Variety penalty to avoid repetition
 * - Softmax sampling for probabilistic selection
 */

// import { getBestExerciseForItem } from '../utils/exerciseScoring.js';
import { 
  buildProficiencyProfile, 
  determineVocabItemStage 
} from '../utils/exerciseScoringIntegration.js';
import { 
  selectSessionItems,
  categorizeItemsBySRS 
} from '../utils/spacedRepetition.js';
import { 
  selectExerciseForItem,
  countRecentExerciseTypes 
} from '../utils/exerciseSelection.js';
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
   * with SRS-based item selection and improved exercise selection.
   * 
   * @param {Array} vocabularyItems - Array of vocabulary items from assignment
   * @param {Object} studentProgress - StudentAssignmentProgress document
   * @param {Object} options - Additional options
   * @param {boolean} [options.useSRS] - Whether to use SRS for item selection
   * @param {number} [options.sessionSize] - Target session size
   * @param {number} [options.varietyAlpha] - Variety penalty coefficient
   * @param {number} [options.temperature] - Softmax temperature
   * @returns {Promise<Array>} Array of exercise objects
   */
  async buildExercises(vocabularyItems, studentProgress = null, options = {}) {
    const {
      useSRS = false, // Enable SRS selection when ready
      sessionSize = 20,
      varietyAlpha = 0.4,
      temperature = 0.7
    } = options;
    
    console.log('[SessionExerciseBuilder] Building exercises for', vocabularyItems.length, 'items');

    if (!vocabularyItems || vocabularyItems.length === 0) {
      throw new Error('No vocabulary items provided');
    }

    // PART 2: SRS-based item selection (optional)
    // Note: SRS item selection should only be used when ALL vocabulary items are provided
    // and we want the system to decide which ones to practice. If specific items are
    // already selected (e.g., from frontend bucket filtering), skip this step.
    let selectedItems = vocabularyItems;
    
    // Only apply SRS filtering if we have many items and useSRS is explicitly enabled
    // This prevents double-filtering when items are already selected by the frontend
    const shouldApplySRSSelection = useSRS && 
                                     studentProgress && 
                                     studentProgress.vocabularyProgress &&
                                     vocabularyItems.length > sessionSize;
    
    if (shouldApplySRSSelection) {
      console.log('[SessionExerciseBuilder] Using SRS for item selection');
      
      // Map vocabulary items to include their progress/SRS state
      const itemsWithProgress = vocabularyItems.map(vocabItem => {
        const progress = studentProgress.vocabularyProgress.find(
          vp => vp.vocabularyItemId.toString() === vocabItem._id.toString()
        );
        
        return {
          ...vocabItem,
          vocabularyItemId: vocabItem._id,
          srs: progress?.srs,
          ...progress
        };
      });
      
      // Select items based on SRS state
      const selected = selectSessionItems(itemsWithProgress, {
        sessionSize,
        now: new Date()
      });
      
      // Map back to vocabulary items
      selectedItems = selected.map(item => {
        return vocabularyItems.find(v => v._id.toString() === item.vocabularyItemId.toString());
      }).filter(Boolean);
      
      console.log(`[SessionExerciseBuilder] SRS selected ${selectedItems.length} items from ${vocabularyItems.length}`);
    } else {
      console.log('[SessionExerciseBuilder] Skipping SRS item selection (items already pre-selected or count <= sessionSize)');
    }

    const sessionId = `session-${Date.now()}`;
    const exercises = [];
    const recentExercises = []; // Track exercise types for variety penalty

    for (const vocabItem of selectedItems) {
      try {
        // Get proficiency profile for this item
        const proficiency = this.getProficiencyForItem(vocabItem._id, studentProgress);
        
        // Get vocab progress to determine stage for THIS specific item
        const vocabProgress = studentProgress?.vocabularyProgress?.find(
          vp => vp.vocabularyItemId.toString() === vocabItem._id.toString()
        ) || null;
        
        // Determine stage for this specific vocabulary item
        const currentStage = determineVocabItemStage(vocabProgress);
        
        // PART 3: Improved exercise selection with stage gating, variety penalty, and softmax
        const selection = selectExerciseForItem({
          proficiency,
          currentStage,
          skillWeights: this.skillWeights,
          studentSkillPrefs: this.studentSkillPrefs,
          recentExercises,
          varietyAlpha,
          temperature
        });

        const selectedExercise = selection.selectedExercise;

        console.log(`[SessionExerciseBuilder] Item "${vocabItem.studyLanguageText}" (stage ${currentStage}) -> ${selectedExercise}`, {
          allowed: selection.allowedTypes.length,
          recentCounts: selection.recentCounts[selectedExercise] || 0
        });

        // Build the exercise
        const exercise = await this.buildExerciseForType(
          selectedExercise,
          vocabItem,
          selectedItems,
          sessionId
        );

        if (exercise) {
          exercises.push(exercise);
          recentExercises.push(selectedExercise);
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
   * Output: Native text (flashcard with self-rating)
   */
  async buildReadTranslate(vocabItem, allVocabItems, sessionId) {
    const audioBase64 = await this.fetchAudioAsBase64(vocabItem.studyLanguageAudio);

    return {
      vocabularyItemId: vocabItem._id,
      exercise_session_id: sessionId,
      task: 'translateWord',
      question: {
        foreign_audio: audioBase64,
        foreign_text: vocabItem.studyLanguageText,
        native_text: vocabItem.translationText
      },
      inputModality: 'text',
      outputModality: 'flashcard',
      exerciseType: 'read_translate'
    };
  }

  /**
   * Listen and translate
   * Input: Foreign audio only
   * Output: Native text (flashcard with self-rating)
   */
  async buildListenTranslate(vocabItem, allVocabItems, sessionId) {
    const audioBase64 = await this.fetchAudioAsBase64(vocabItem.studyLanguageAudio);

    return {
      vocabularyItemId: vocabItem._id,
      exercise_session_id: sessionId,
      task: 'translateWord',
      question: {
        foreign_audio: audioBase64,
        foreign_text: vocabItem.studyLanguageText,
        native_text: vocabItem.translationText
      },
      inputModality: 'audio',
      outputModality: 'flashcard',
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
        foreign_audio: audioBase64,
        foreign_text: vocabItem.studyLanguageText,
        native_text: vocabItem.translationText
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
    const audioBase64 = await this.fetchAudioAsBase64(vocabItem.studyLanguageAudio);

    return {
      vocabularyItemId: vocabItem._id,
      exercise_session_id: sessionId,
      task: 'translateWord',
      question: {
        foreign_audio: audioBase64,
        foreign_text: vocabItem.studyLanguageText,
        native_text: vocabItem.translationText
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
        foreign_audio: audioBase64,
        foreign_text: vocabItem.studyLanguageText,
        native_text: vocabItem.translationText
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
        foreign_audio: null,
        foreign_text: vocabItem.studyLanguageText,
        native_text: vocabItem.translationText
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
        foreign_audio: audioBase64,
        foreign_text: vocabItem.studyLanguageText,
        native_text: vocabItem.translationText
      },
      inputModality: 'audio',
      outputModality: 'keyboard',
      exerciseType: 'transcribe'
    };
  }

  /**
   * Build grouped exercises based on skill filter
   * Groups multiple vocab items per exercise type
   * Uses improved selection with stage gating and variety penalty
   * 
   * @param {Array} vocabularyItems - Array of vocabulary items from assignment
   * @param {Object} studentProgress - StudentAssignmentProgress document
   * @param {String} skillFilter - Skill to focus on: 'translating', 'listening', 'reading', 'speaking', 'writing', or 'mixed'
   * @param {Object} options - Additional options
   * @param {boolean} [options.useSRS] - Whether to use SRS for item selection
   * @param {number} [options.sessionSize] - Target session size
   * @param {number} [options.varietyAlpha] - Variety penalty coefficient
   * @param {number} [options.temperature] - Softmax temperature
   * @returns {Promise<Array>} Array of exercise objects grouped by type
   */
  async buildGroupedExercises(vocabularyItems, studentProgress = null, skillFilter = 'mixed', options = {}) {
    const {
      useSRS = false,
      sessionSize = 20,
      varietyAlpha = 0.4,
      temperature = 0.7
    } = options;
    
    console.log('[SessionExerciseBuilder] Building grouped exercises for', vocabularyItems.length, 'items with skill filter:', skillFilter);
    console.log('[SessionExerciseBuilder] Options:', { useSRS, sessionSize, varietyAlpha, temperature });

    if (!vocabularyItems || vocabularyItems.length === 0) {
      throw new Error('No vocabulary items provided');
    }

    // PART 2: SRS-based item selection (optional)
    // Note: SRS item selection should only be used when ALL vocabulary items are provided
    // and we want the system to decide which ones to practice. If specific items are
    // already selected (e.g., from frontend bucket filtering), skip this step.
    let selectedItems = vocabularyItems;
    let exercisesPerItem = 1; // Default: 1 exercise per item
    
    // Only apply SRS filtering if we have many items and useSRS is explicitly enabled
    // This prevents double-filtering when items are already selected by the frontend
    const shouldApplySRSSelection = useSRS && 
                                     studentProgress && 
                                     studentProgress.vocabularyProgress;
    
    if (shouldApplySRSSelection) {
      console.log('[SessionExerciseBuilder] Using SRS for item selection in buildGroupedExercises');
      
      // Map vocabulary items to include their progress/SRS state
      const itemsWithProgress = vocabularyItems.map(vocabItem => {
        const progress = studentProgress.vocabularyProgress.find(
          vp => vp.vocabularyItemId.toString() === vocabItem._id.toString()
        );
        
        // Ensure SRS state is initialized if it doesn't exist
        const srsState = progress?.srs || null;
        
        const mappedItem = {
          ...vocabItem,
          vocabularyItemId: vocabItem._id,
          srs: srsState,
          status: progress?.status || 'not_started',
        };
        
        return mappedItem;
      });
      
      console.log('[SessionExerciseBuilder] Sample item for SRS:', JSON.stringify(itemsWithProgress[0], null, 2));
      
      // Select items based on SRS state - request sessionSize items
      const selected = selectSessionItems(itemsWithProgress, {
        sessionSize: sessionSize,
        now: new Date()
      });
      
      // Map back to vocabulary items
      selectedItems = selected.map(item => {
        return vocabularyItems.find(v => v._id.toString() === item.vocabularyItemId.toString());
      }).filter(Boolean);
      
      // Always use 1 exercise per item for SRS
      // The sessionSize parameter controls how many items are selected, not exercises per item
      exercisesPerItem = 1;
      
      console.log(`[SessionExerciseBuilder] SRS selected ${selectedItems.length} items from ${vocabularyItems.length} (requested ${sessionSize})`);
    } else {
      console.log('[SessionExerciseBuilder] Skipping SRS item selection (items already pre-selected)');
      // For custom practice (non-SRS), always use 1 exercise per item
      // Users manually select items and expect each item to appear once
      exercisesPerItem = 1;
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

    // Track recent exercises for variety penalty
    const recentExercises = [];
    const vocabByExerciseType = {};

    for (const vocabItem of selectedItems) {
      try {
        // Get proficiency profile for this item
        const proficiency = this.getProficiencyForItem(vocabItem._id, studentProgress);
        
        // Get vocab progress to determine stage for THIS specific item
        const vocabProgress = studentProgress?.vocabularyProgress?.find(
          vp => vp.vocabularyItemId.toString() === vocabItem._id.toString()
        ) || null;
        
        // Determine stage for this specific vocabulary item
        const currentStage = determineVocabItemStage(vocabProgress);
        
        // Generate multiple exercises per item if needed
        for (let i = 0; i < exercisesPerItem; i++) {
          // Use improved exercise selection with stage gating and variety penalty
          const selection = selectExerciseForItem({
            proficiency,
            currentStage,
            skillWeights: this.skillWeights,
            studentSkillPrefs: this.studentSkillPrefs,
            recentExercises,
            varietyAlpha,
            temperature
          });

          let selectedExerciseType = selection.selectedExercise;

          // If selected exercise is not in allowed types (due to skill filter), find next best
          if (!allowedExerciseTypes.includes(selectedExerciseType)) {
            // Get base scores for all allowed types
            const allowedScores = {};
            for (const type of allowedExerciseTypes) {
              if (selection.baseScores[type] !== undefined) {
                allowedScores[type] = selection.baseScores[type];
              }
            }
            
            // If we have allowed types with scores, pick the best one
            if (Object.keys(allowedScores).length > 0) {
              const sortedAllowed = Object.entries(allowedScores)
                .sort((a, b) => b[1] - a[1]);
              selectedExerciseType = sortedAllowed[0][0];
            } else {
              // Fallback to first allowed type
              selectedExerciseType = allowedExerciseTypes[0];
            }
          }

          console.log(`[SessionExerciseBuilder] Item "${vocabItem.studyLanguageText}" (stage ${currentStage}) #${i+1}/${exercisesPerItem} -> ${selectedExerciseType}`);

          // Group by exercise type
          if (!vocabByExerciseType[selectedExerciseType]) {
            vocabByExerciseType[selectedExerciseType] = [];
          }
          vocabByExerciseType[selectedExerciseType].push(vocabItem);
          recentExercises.push(selectedExerciseType);
        }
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
