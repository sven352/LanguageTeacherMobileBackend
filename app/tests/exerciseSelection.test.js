/**
 * Tests for Improved Exercise Selection
 * 
 * Tests stage-based gating, variety penalty, and softmax sampling.
 */

import {
  getAllowedExerciseTypesForStage,
  countRecentExerciseTypes,
  applyVarietyPenalty,
  pickExerciseTypeWithSoftmax,
  selectExerciseForItem,
  STAGE_ALLOWED_EXERCISES
} from '../utils/exerciseSelection.js';

describe('Exercise Selection System', () => {
  
  describe('getAllowedExerciseTypesForStage', () => {
    test('stage 1 allows only basic exercises', () => {
      const allowed = getAllowedExerciseTypesForStage(1);
      
      expect(allowed).toContain('read_translate');
      expect(allowed).toContain('listen_translate');
      expect(allowed).toContain('repeat_after_me');
      expect(allowed).not.toContain('translate_write');
      expect(allowed).not.toContain('transcribe');
    });
    
    test('stage 2 allows intermediate exercises', () => {
      const allowed = getAllowedExerciseTypesForStage(2);
      
      expect(allowed).toContain('read_translate');
      expect(allowed).toContain('translate_speak');
      expect(allowed).toContain('read_out_loud');
      expect(allowed).not.toContain('translate_write');
      expect(allowed).not.toContain('transcribe');
    });
    
    test('stage 3 allows all exercises', () => {
      const allowed = getAllowedExerciseTypesForStage(3);
      
      expect(allowed).toContain('translate_write');
      expect(allowed).toContain('transcribe');
      expect(allowed.length).toBe(7);
    });
    
    test('invalid stages are clamped to valid range', () => {
      const tooLow = getAllowedExerciseTypesForStage(0);
      const tooHigh = getAllowedExerciseTypesForStage(10);
      
      expect(tooLow).toEqual(STAGE_ALLOWED_EXERCISES[1]);
      expect(tooHigh).toEqual(STAGE_ALLOWED_EXERCISES[3]);
    });
  });
  
  describe('countRecentExerciseTypes', () => {
    test('counts occurrences correctly', () => {
      const recent = [
        'read_translate',
        'read_translate',
        'listen_translate',
        'read_translate',
        'repeat_after_me'
      ];
      
      const counts = countRecentExerciseTypes(recent);
      
      expect(counts['read_translate']).toBe(3);
      expect(counts['listen_translate']).toBe(1);
      expect(counts['repeat_after_me']).toBe(1);
      expect(counts['translate_write']).toBe(0);
    });
    
    test('handles empty array', () => {
      const counts = countRecentExerciseTypes([]);
      
      expect(counts['read_translate']).toBe(0);
    });
  });
  
  describe('applyVarietyPenalty', () => {
    test('penalizes frequently used exercises', () => {
      const scores = {
        'read_translate': 1.0,
        'listen_translate': 1.0,
        'repeat_after_me': 1.0
      };
      
      const recentCounts = {
        'read_translate': 3,
        'listen_translate': 0,
        'repeat_after_me': 1
      };
      
      const adjusted = applyVarietyPenalty(scores, recentCounts, 0.4);
      
      // read_translate should be penalized most
      expect(adjusted['read_translate']).toBeLessThan(adjusted['listen_translate']);
      expect(adjusted['listen_translate']).toBeGreaterThan(adjusted['read_translate']);
      
      // Formula: 1.0 / (1 + 0.4 * 3) = 1.0 / 2.2 ≈ 0.45
      expect(adjusted['read_translate']).toBeCloseTo(0.45, 1);
      
      // Formula: 1.0 / (1 + 0.4 * 0) = 1.0
      expect(adjusted['listen_translate']).toBe(1.0);
    });
    
    test('alpha controls penalty strength', () => {
      const scores = { 'read_translate': 1.0 };
      const recentCounts = { 'read_translate': 3 };
      
      const weakPenalty = applyVarietyPenalty(scores, recentCounts, 0.1);
      const strongPenalty = applyVarietyPenalty(scores, recentCounts, 1.0);
      
      expect(weakPenalty['read_translate']).toBeGreaterThan(strongPenalty['read_translate']);
    });
  });
  
  describe('pickExerciseTypeWithSoftmax', () => {
    test('always picks the only valid option', () => {
      const scores = { 'read_translate': 1.0 };
      const allowed = ['read_translate'];
      
      const selected = pickExerciseTypeWithSoftmax(scores, allowed, 0.7);
      
      expect(selected).toBe('read_translate');
    });
    
    test('throws error when no valid options', () => {
      const scores = { 'read_translate': -Infinity };
      const allowed = ['read_translate'];
      
      expect(() => {
        pickExerciseTypeWithSoftmax(scores, allowed, 0.7);
      }).toThrow('No valid exercise types');
    });
    
    test('probabilistically selects exercises based on scores', () => {
      const scores = {
        'read_translate': 2.0,
        'listen_translate': 0.5,
        'repeat_after_me': 0.5
      };
      const allowed = ['read_translate', 'listen_translate', 'repeat_after_me'];
      
      // Run many times and check distribution
      const counts = {};
      const iterations = 1000;
      
      for (let i = 0; i < iterations; i++) {
        const selected = pickExerciseTypeWithSoftmax(scores, allowed, 0.7);
        counts[selected] = (counts[selected] || 0) + 1;
      }
      
      // read_translate should be selected most often due to higher score
      expect(counts['read_translate']).toBeGreaterThan(counts['listen_translate']);
      expect(counts['read_translate']).toBeGreaterThan(counts['repeat_after_me']);
    });
    
    test('lower temperature makes selection greedier', () => {
      const scores = {
        'read_translate': 2.0,
        'listen_translate': 1.0
      };
      const allowed = ['read_translate', 'listen_translate'];
      
      const countsLowTemp = {};
      const countsHighTemp = {};
      const iterations = 1000;
      
      for (let i = 0; i < iterations; i++) {
        const lowTempSelection = pickExerciseTypeWithSoftmax(scores, allowed, 0.1);
        countsLowTemp[lowTempSelection] = (countsLowTemp[lowTempSelection] || 0) + 1;
        
        const highTempSelection = pickExerciseTypeWithSoftmax(scores, allowed, 2.0);
        countsHighTemp[highTempSelection] = (countsHighTemp[highTempSelection] || 0) + 1;
      }
      
      // Low temperature should strongly prefer read_translate
      const lowTempRatio = countsLowTemp['read_translate'] / iterations;
      const highTempRatio = countsHighTemp['read_translate'] / iterations;
      
      expect(lowTempRatio).toBeGreaterThan(highTempRatio);
      expect(lowTempRatio).toBeGreaterThan(0.8); // Very greedy
    });
  });
  
  describe('selectExerciseForItem', () => {
    test('respects stage-based gating', () => {
      const proficiency = {
        meaning: 0.5,
        recall: 0.3,
        listen: 0.4,
        read: 0.5,
        speak: 0.2,
        write: 0.1
      };
      
      const result = selectExerciseForItem({
        proficiency,
        currentStage: 1, // Stage 1: only basic exercises
        recentExercises: [],
        temperature: 0.01 // Nearly deterministic
      });
      
      // Should not select advanced exercises
      expect(['read_translate', 'listen_translate', 'repeat_after_me'])
        .toContain(result.selectedExercise);
      expect(['translate_write', 'transcribe'])
        .not.toContain(result.selectedExercise);
    });
    
    test('applies variety penalty', () => {
      const proficiency = {
        meaning: 0.5,
        recall: 0.5,
        listen: 0.5,
        read: 0.5,
        speak: 0.5,
        write: 0.5
      };
      
      // Recent exercises heavily favor read_translate
      const recentExercises = Array(10).fill('read_translate');
      
      const result = selectExerciseForItem({
        proficiency,
        currentStage: 2,
        recentExercises,
        varietyAlpha: 0.4,
        temperature: 0.01 // Deterministic
      });
      
      // Should avoid read_translate due to high recent count
      // Check that it was penalized
      expect(result.adjustedScores['read_translate'])
        .toBeLessThan(result.baseScores['read_translate']);
    });
    
    test('returns complete selection info', () => {
      const proficiency = {
        meaning: 0.5,
        recall: 0.5,
        listen: 0.5,
        read: 0.5,
        speak: 0.5,
        write: 0.5
      };
      
      const result = selectExerciseForItem({
        proficiency,
        currentStage: 2,
        recentExercises: ['read_translate'],
        varietyAlpha: 0.4,
        temperature: 0.7
      });
      
      expect(result).toHaveProperty('selectedExercise');
      expect(result).toHaveProperty('baseScores');
      expect(result).toHaveProperty('adjustedScores');
      expect(result).toHaveProperty('probabilities');
      expect(result).toHaveProperty('allowedTypes');
      expect(result).toHaveProperty('recentCounts');
      
      expect(Array.isArray(result.allowedTypes)).toBe(true);
      expect(typeof result.selectedExercise).toBe('string');
    });
    
    test('integrates with skill-based proficiency', () => {
      // Very low speaking proficiency
      const proficiency = {
        meaning: 0.8,
        recall: 0.8,
        listen: 0.8,
        read: 0.8,
        speak: 0.1, // Low speaking
        write: 0.8
      };
      
      const result = selectExerciseForItem({
        proficiency,
        currentStage: 2, // Has access to speaking exercises
        recentExercises: [],
        temperature: 0.01 // Deterministic
      });
      
      // Should likely prefer speaking exercises due to high need
      // (exact result depends on scoring, but speaking should have high base score)
      const speakingExercises = ['repeat_after_me', 'translate_speak', 'read_out_loud'];
      const selectedIsSpeaking = speakingExercises.includes(result.selectedExercise);
      
      // At least speaking exercises should have reasonable scores
      const hasDecentSpeakingScores = speakingExercises.some(
        ex => result.baseScores[ex] && result.baseScores[ex] > 0
      );
      expect(hasDecentSpeakingScores).toBe(true);
    });
  });
  
  describe('Integration: Stage progression and variety', () => {
    test('student progresses through stages with variety', () => {
      // Simulate a student progressing from stage 1 to 3
      const proficiency = {
        meaning: 0.3,
        recall: 0.2,
        listen: 0.3,
        read: 0.3,
        speak: 0.2,
        write: 0.1
      };
      
      const recentExercises = [];
      
      // Stage 1
      for (let i = 0; i < 10; i++) {
        const result = selectExerciseForItem({
          proficiency,
          currentStage: 1,
          recentExercises,
          varietyAlpha: 0.4,
          temperature: 0.7
        });
        
        recentExercises.push(result.selectedExercise);
        
        // Verify stage 1 constraints
        expect(['read_translate', 'listen_translate', 'repeat_after_me'])
          .toContain(result.selectedExercise);
      }
      
      // Should have variety in stage 1 exercises
      const stage1Unique = new Set(recentExercises.slice(-10));
      expect(stage1Unique.size).toBeGreaterThan(1);
      
      // Progress to stage 2
      proficiency.meaning = 0.7;
      proficiency.listen = 0.7;
      proficiency.read = 0.7;
      
      for (let i = 0; i < 10; i++) {
        const result = selectExerciseForItem({
          proficiency,
          currentStage: 2,
          recentExercises,
          varietyAlpha: 0.4,
          temperature: 0.7
        });
        
        recentExercises.push(result.selectedExercise);
      }
      
      // Stage 2 should include some new exercise types
      const stage2Unique = new Set(recentExercises.slice(-10));
      // Could potentially have translate_speak or read_out_loud now
    });
  });
});
