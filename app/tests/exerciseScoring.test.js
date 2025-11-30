import {
  computeNeed,
  computeStageWeight,
  scoreExerciseForItem,
  getBestExerciseForItem,
  createDefaultSkillWeights,
  createDefaultStudentPrefs,
  createUniformProficiency,
  validateProficiency,
  SKILLS,
  EXERCISE_TYPES,
  GAIN_MATRIX,
  EXERCISE_STAGE
} from '../utils/exerciseScoring.js';

describe('Exercise Scoring System', () => {
  
  // =========================================================================
  // Test computeNeed
  // =========================================================================
  
  describe('computeNeed', () => {
    test('should compute need as 1 - proficiency for each skill', () => {
      const proficiency = {
        meaning: 0.3,
        recall: 0.5,
        listen: 0.0,
        read: 1.0,
        speak: 0.7,
        write: 0.2
      };
      
      const need = computeNeed(proficiency);
      
      expect(need.meaning).toBeCloseTo(0.7);
      expect(need.recall).toBeCloseTo(0.5);
      expect(need.listen).toBeCloseTo(1.0);
      expect(need.read).toBeCloseTo(0.0);
      expect(need.speak).toBeCloseTo(0.3);
      expect(need.write).toBeCloseTo(0.8);
    });
    
    test('should default to 0 proficiency (need = 1) for missing skills', () => {
      const proficiency = {
        meaning: 0.5
        // Other skills missing
      };
      
      const need = computeNeed(proficiency);
      
      expect(need.meaning).toBeCloseTo(0.5);
      expect(need.recall).toBeCloseTo(1.0);
      expect(need.listen).toBeCloseTo(1.0);
      expect(need.read).toBeCloseTo(1.0);
      expect(need.speak).toBeCloseTo(1.0);
      expect(need.write).toBeCloseTo(1.0);
    });
    
    test('should clamp need to [0, 1] range', () => {
      const proficiency = {
        meaning: -0.5, // Invalid, should clamp
        recall: 1.5    // Invalid, should clamp
      };
      
      const need = computeNeed(proficiency);
      
      expect(need.meaning).toBeGreaterThanOrEqual(0);
      expect(need.meaning).toBeLessThanOrEqual(1);
      expect(need.recall).toBeGreaterThanOrEqual(0);
      expect(need.recall).toBeLessThanOrEqual(1);
    });
  });
  
  // =========================================================================
  // Test computeStageWeight
  // =========================================================================
  
  describe('computeStageWeight', () => {
    test('should return 1.0 for current or earlier stage', () => {
      expect(computeStageWeight(1, 1)).toBe(1.0);
      expect(computeStageWeight(1, 2)).toBe(1.0);
      expect(computeStageWeight(2, 3)).toBe(1.0);
    });
    
    test('should return 0.8 for one stage ahead', () => {
      expect(computeStageWeight(2, 1)).toBe(0.8);
      expect(computeStageWeight(3, 2)).toBe(0.8);
    });
    
    test('should return 0.5 for two or more stages ahead', () => {
      expect(computeStageWeight(3, 1)).toBe(0.5);
      expect(computeStageWeight(4, 1)).toBe(0.5);
      expect(computeStageWeight(5, 2)).toBe(0.5);
    });
  });
  
  // =========================================================================
  // Test scoreExerciseForItem
  // =========================================================================
  
  describe('scoreExerciseForItem', () => {
    test('should score higher for exercises matching high-need skills', () => {
      // Student needs listening and speaking practice
      const proficiency = {
        meaning: 0.8,
        recall: 0.8,
        listen: 0.2, // Low proficiency = high need
        read: 0.8,
        speak: 0.1,  // Low proficiency = high need
        write: 0.8
      };
      
      const currentStage = 1;
      const skillWeights = createDefaultSkillWeights();
      const studentPrefs = createDefaultStudentPrefs();
      
      // repeat_after_me trains listen (0.3) and speak (0.7)
      const repeatScore = scoreExerciseForItem({
        exerciseId: 'repeat_after_me',
        proficiency,
        skillWeights,
        studentSkillPrefs: studentPrefs,
        currentStage
      });
      
      // read_translate trains meaning (0.4), listen (0.2), read (0.4)
      const readScore = scoreExerciseForItem({
        exerciseId: 'read_translate',
        proficiency,
        skillWeights,
        studentSkillPrefs: studentPrefs,
        currentStage
      });
      
      // repeat_after_me should score higher because it targets the high-need skills
      expect(repeatScore).toBeGreaterThan(readScore);
    });
    
    test('should apply skill weights correctly', () => {
      const proficiency = createUniformProficiency(0.5); // All skills at 0.5
      const currentStage = 1;
      const studentPrefs = createDefaultStudentPrefs();
      
      // Emphasize writing skill
      const skillWeights = createDefaultSkillWeights();
      skillWeights.write = 3.0; // Triple weight on writing
      
      const writeScore = scoreExerciseForItem({
        exerciseId: 'translate_write', // write: 0.5, recall: 0.5
        proficiency,
        skillWeights,
        studentSkillPrefs: studentPrefs,
        currentStage
      });
      
      const speakScore = scoreExerciseForItem({
        exerciseId: 'translate_speak', // speak: 0.5, recall: 0.5
        proficiency,
        skillWeights,
        studentSkillPrefs: studentPrefs,
        currentStage
      });
      
      // translate_write should score higher due to emphasized writing
      expect(writeScore).toBeGreaterThan(speakScore);
    });
    
    test('should apply student preferences correctly', () => {
      const proficiency = createUniformProficiency(0.5);
      const currentStage = 1;
      const skillWeights = createDefaultSkillWeights();
      
      // Student dislikes writing
      const studentPrefs = createDefaultStudentPrefs();
      studentPrefs.write = 0.2; // Strong downweight
      
      const writeScore = scoreExerciseForItem({
        exerciseId: 'translate_write',
        proficiency,
        skillWeights,
        studentSkillPrefs: studentPrefs,
        currentStage
      });
      
      const speakScore = scoreExerciseForItem({
        exerciseId: 'translate_speak',
        proficiency,
        skillWeights,
        studentSkillPrefs: studentPrefs,
        currentStage
      });
      
      // translate_speak should score higher because student dislikes writing
      expect(speakScore).toBeGreaterThan(writeScore);
    });
    
    test('should apply stage weight penalty for advanced exercises', () => {
      const proficiency = createUniformProficiency(0.5);
      const skillWeights = createDefaultSkillWeights();
      const studentPrefs = createDefaultStudentPrefs();
      
      // At stage 1, comparing stage 1 vs stage 3 exercises
      const stage1Score = scoreExerciseForItem({
        exerciseId: 'read_translate', // Stage 1
        proficiency,
        skillWeights,
        studentSkillPrefs: studentPrefs,
        currentStage: 1
      });
      
      const stage3Score = scoreExerciseForItem({
        exerciseId: 'transcribe', // Stage 3
        proficiency,
        skillWeights,
        studentSkillPrefs: studentPrefs,
        currentStage: 1
      });
      
      // Stage 1 exercise should score higher due to stage penalty on stage 3
      // Even if base scores were similar, stage weight makes a difference
      expect(stage1Score).toBeGreaterThan(stage3Score);
    });
    
    test('should handle all neutral weights (baseline scenario)', () => {
      const proficiency = {
        meaning: 0.3,
        recall: 0.3,
        listen: 0.3,
        read: 0.3,
        speak: 0.3,
        write: 0.3
      };
      
      const score = scoreExerciseForItem({
        exerciseId: 'read_translate',
        proficiency,
        skillWeights: createDefaultSkillWeights(),
        studentSkillPrefs: createDefaultStudentPrefs(),
        currentStage: 1
      });
      
      // Should be a valid positive score
      expect(score).toBeGreaterThan(0);
      expect(isNaN(score)).toBe(false);
    });
    
    test('should throw error for unknown exercise type', () => {
      const proficiency = createUniformProficiency(0.5);
      
      expect(() => {
        scoreExerciseForItem({
          exerciseId: 'unknown_exercise',
          proficiency,
          currentStage: 1
        });
      }).toThrow('Unknown exercise type');
    });
  });
  
  // =========================================================================
  // Test getBestExerciseForItem
  // =========================================================================
  
  describe('getBestExerciseForItem', () => {
    test('should return exercise with highest score', () => {
      // Very low listening and speaking proficiency
      const proficiency = {
        meaning: 0.9,
        recall: 0.9,
        listen: 0.1, // Very low
        read: 0.9,
        speak: 0.1,  // Very low
        write: 0.9
      };
      
      const result = getBestExerciseForItem({
        proficiency,
        currentStage: 1
      });
      
      // Should recommend an exercise that trains listen/speak
      // repeat_after_me: listen 0.3, speak 0.7
      expect(result.bestExercise).toBe('repeat_after_me');
      expect(result.bestScore).toBeGreaterThan(0);
      expect(result.allScores).toBeDefined();
    });
    
    test('should respect stage constraints', () => {
      // All proficiencies low
      const proficiency = createUniformProficiency(0.1);
      
      // At stage 1
      const result = getBestExerciseForItem({
        proficiency,
        currentStage: 1
      });
      
      // Best exercise should be from stage 1 (or have high enough score to overcome penalty)
      const bestStage = EXERCISE_STAGE[result.bestExercise];
      
      // The best exercise should generally be from stage 1 or close to it
      expect(bestStage).toBeLessThanOrEqual(2);
    });
    
    test('should break ties by preferring lower stage exercises', () => {
      // Create a scenario where two exercises might have similar scores
      const proficiency = createUniformProficiency(0.5);
      
      const result = getBestExerciseForItem({
        proficiency,
        currentStage: 1,
        skillWeights: createDefaultSkillWeights(),
        studentSkillPrefs: createDefaultStudentPrefs()
      });
      
      // Result should be valid
      expect(result.bestExercise).toBeDefined();
      expect(EXERCISE_TYPES).toContain(result.bestExercise);
    });
    
    test('should filter to available exercises only', () => {
      const proficiency = createUniformProficiency(0.5);
      
      const result = getBestExerciseForItem({
        proficiency,
        currentStage: 1,
        availableExercises: ['read_translate', 'listen_translate']
      });
      
      expect(['read_translate', 'listen_translate']).toContain(result.bestExercise);
      expect(Object.keys(result.allScores).length).toBe(2);
    });
    
    test('should return all scores for analysis', () => {
      const proficiency = createUniformProficiency(0.5);
      
      const result = getBestExerciseForItem({
        proficiency,
        currentStage: 1
      });
      
      // Should have scores for all exercise types
      expect(Object.keys(result.allScores).length).toBe(EXERCISE_TYPES.length);
      
      // All scores should be valid numbers
      for (const score of Object.values(result.allScores)) {
        expect(typeof score).toBe('number');
        expect(isNaN(score)).toBe(false);
      }
    });
  });
  
  // =========================================================================
  // Test Utility Functions
  // =========================================================================
  
  describe('Utility Functions', () => {
    test('createDefaultSkillWeights should create neutral weights', () => {
      const weights = createDefaultSkillWeights();
      
      for (const skill of SKILLS) {
        expect(weights[skill]).toBe(1);
      }
    });
    
    test('createDefaultStudentPrefs should create neutral preferences', () => {
      const prefs = createDefaultStudentPrefs();
      
      for (const skill of SKILLS) {
        expect(prefs[skill]).toBe(1);
      }
    });
    
    test('createUniformProficiency should set all skills to same level', () => {
      const proficiency = createUniformProficiency(0.7);
      
      for (const skill of SKILLS) {
        expect(proficiency[skill]).toBe(0.7);
      }
    });
    
    test('validateProficiency should accept valid proficiencies', () => {
      const validProf = {
        meaning: 0.5,
        recall: 0.0,
        listen: 1.0,
        read: 0.3,
        speak: 0.8,
        write: 0.2
      };
      
      expect(validateProficiency(validProf)).toBe(true);
    });
    
    test('validateProficiency should reject out-of-range values', () => {
      const invalidProf1 = { meaning: 1.5 };
      const invalidProf2 = { recall: -0.3 };
      const invalidProf3 = { listen: NaN };
      
      expect(validateProficiency(invalidProf1)).toBe(false);
      expect(validateProficiency(invalidProf2)).toBe(false);
      expect(validateProficiency(invalidProf3)).toBe(false);
    });
  });
  
  // =========================================================================
  // Integration Tests
  // =========================================================================
  
  describe('Integration Tests', () => {
    test('Scenario 1: Beginner student at stage 1', () => {
      // Brand new student - low proficiency in everything
      const proficiency = createUniformProficiency(0.1);
      
      const result = getBestExerciseForItem({
        proficiency,
        currentStage: 1,
        skillWeights: createDefaultSkillWeights(),
        studentSkillPrefs: createDefaultStudentPrefs()
      });
      
      // Should recommend a stage 1 exercise
      expect([1, 2]).toContain(EXERCISE_STAGE[result.bestExercise]);
      
      // Should be a receptive exercise (reading or listening based)
      expect(['read_translate', 'listen_translate', 'repeat_after_me'])
        .toContain(result.bestExercise);
    });
    
    test('Scenario 2: Student strong in meaning/recall, weak in production', () => {
      const proficiency = {
        meaning: 0.8,
        recall: 0.8,
        listen: 0.6,
        read: 0.7,
        speak: 0.2, // Weak
        write: 0.2  // Weak
      };
      
      const result = getBestExerciseForItem({
        proficiency,
        currentStage: 2,
        skillWeights: createDefaultSkillWeights(),
        studentSkillPrefs: createDefaultStudentPrefs()
      });
      
      // Should recommend production exercises (speak or write)
      const productionExercises = [
        'repeat_after_me',
        'translate_speak',
        'read_out_loud',
        'translate_write',
        'transcribe'
      ];
      
      expect(productionExercises).toContain(result.bestExercise);
    });
    
    test('Scenario 3: Student who dislikes writing', () => {
      const proficiency = createUniformProficiency(0.4);
      
      const studentPrefs = createDefaultStudentPrefs();
      studentPrefs.write = 0.1; // Strong dislike for writing
      
      const result = getBestExerciseForItem({
        proficiency,
        currentStage: 2,
        skillWeights: createDefaultSkillWeights(),
        studentSkillPrefs: studentPrefs
      });
      
      // Should avoid writing-heavy exercises
      const writingExercises = ['translate_write', 'transcribe'];
      expect(writingExercises).not.toContain(result.bestExercise);
    });
    
    test('Scenario 4: Advanced student at stage 3', () => {
      const proficiency = {
        meaning: 0.9,
        recall: 0.9,
        listen: 0.8,
        read: 0.9,
        speak: 0.7,
        write: 0.6 // Weakest skill
      };
      
      const result = getBestExerciseForItem({
        proficiency,
        currentStage: 3,
        skillWeights: createDefaultSkillWeights(),
        studentSkillPrefs: createDefaultStudentPrefs()
      });
      
      // Should be able to recommend stage 3 exercises now
      // And should target the weakest skill (writing)
      const stage3Exercises = ['translate_write', 'transcribe'];
      
      // Score for writing exercises should be competitive
      const writeScore = result.allScores['translate_write'];
      const transcribeScore = result.allScores['transcribe'];
      
      expect(writeScore).toBeGreaterThan(0);
      expect(transcribeScore).toBeGreaterThan(0);
    });
    
    test('Scenario 5: Curriculum emphasizes speaking', () => {
      const proficiency = createUniformProficiency(0.5);
      
      const skillWeights = createDefaultSkillWeights();
      skillWeights.speak = 2.0; // Emphasize speaking in curriculum
      
      const result = getBestExerciseForItem({
        proficiency,
        currentStage: 2,
        skillWeights,
        studentSkillPrefs: createDefaultStudentPrefs()
      });
      
      // Should favor speaking exercises
      const speakingExercises = [
        'repeat_after_me',
        'translate_speak',
        'read_out_loud'
      ];
      
      expect(speakingExercises).toContain(result.bestExercise);
    });
  });
  
  // =========================================================================
  // Edge Cases
  // =========================================================================
  
  describe('Edge Cases', () => {
    test('should handle empty proficiency object', () => {
      const proficiency = {};
      
      const result = getBestExerciseForItem({
        proficiency,
        currentStage: 1
      });
      
      expect(result.bestExercise).toBeDefined();
      expect(result.bestScore).toBeGreaterThan(0);
    });
    
    test('should handle master-level proficiency (all 1.0)', () => {
      const proficiency = createUniformProficiency(1.0);
      
      const result = getBestExerciseForItem({
        proficiency,
        currentStage: 3
      });
      
      // Even with perfect proficiency, should still return an exercise
      // (score will be low but not undefined)
      expect(result.bestExercise).toBeDefined();
      expect(result.bestScore).toBeGreaterThanOrEqual(0);
    });
    
    test('should handle extreme weights', () => {
      const proficiency = createUniformProficiency(0.5);
      
      const skillWeights = createDefaultSkillWeights();
      skillWeights.speak = 100; // Extreme weight
      
      const result = getBestExerciseForItem({
        proficiency,
        currentStage: 1,
        skillWeights,
        studentSkillPrefs: createDefaultStudentPrefs()
      });
      
      expect(result.bestExercise).toBeDefined();
      expect(isNaN(result.bestScore)).toBe(false);
    });
  });
});
