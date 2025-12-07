/**
 * Integration Tests for SRS + Exercise Selection + SessionExerciseBuilder
 * 
 * Tests the complete flow from session creation through exercise evaluation.
 */

import {
  deriveQualityScore,
  updateSRS,
  initializeSRS,
  selectSessionItems
} from '../utils/spacedRepetition.js';

import {
  selectExerciseForItem,
  getAllowedExerciseTypesForStage
} from '../utils/exerciseSelection.js';

import { determineVocabItemStage } from '../utils/exerciseScoringIntegration.js';

describe('SRS + Exercise Selection Integration', () => {
  
  describe('Complete learning cycle for a vocabulary item', () => {
    test('item progresses through SRS states with exercises', () => {
      // Start with a new item
      let srs = initializeSRS();
      let vocabProgress = {
        vocabularyItemId: 'test-item-1',
        attemptsCount: 0,
        correctCount: 0,
        status: 'not_started',
        srs
      };
      
      // Initial stage should be 1
      let stage = determineVocabItemStage(vocabProgress);
      expect(stage).toBe(1);
      
      // First practice - correct (q=4)
      let q = deriveQualityScore({
        isCorrect: true,
        exerciseType: 'read_translate',
        confidence: 0.7
      });
      
      srs = updateSRS(srs, q, new Date('2025-01-01'));
      vocabProgress.attemptsCount = 1;
      vocabProgress.correctCount = 1;
      vocabProgress.status = 'in_progress';
      vocabProgress.srs = srs;
      
      expect(srs.repetitions).toBe(1);
      expect(srs.intervalDays).toBe(1);
      
      // Second practice - correct (q=4)
      q = deriveQualityScore({
        isCorrect: true,
        exerciseType: 'listen_translate',
        confidence: 0.8
      });
      
      srs = updateSRS(srs, q, new Date('2025-01-02'));
      vocabProgress.attemptsCount = 2;
      vocabProgress.correctCount = 2;
      vocabProgress.srs = srs;
      
      expect(srs.repetitions).toBe(2);
      expect(srs.intervalDays).toBe(6);
      
      // Third practice - correct (q=5), high confidence
      q = deriveQualityScore({
        isCorrect: true,
        exerciseType: 'translate_speak',
        confidence: 0.95
      });
      
      srs = updateSRS(srs, q, new Date('2025-01-08'));
      vocabProgress.attemptsCount = 3;
      vocabProgress.correctCount = 3;
      vocabProgress.srs = srs;
      
      expect(srs.repetitions).toBe(3);
      expect(srs.easeFactor).toBeGreaterThan(2.5); // Increased due to high quality
      
      // After multiple successes, stage should progress
      stage = determineVocabItemStage(vocabProgress);
      expect(stage).toBeGreaterThan(1);
    });
    
    test('item regresses when answered incorrectly', () => {
      // Item with some progress
      let srs = {
        repetitions: 2,
        intervalDays: 6,
        easeFactor: 2.5,
        consecutiveFails: 0,
        nextReviewAt: new Date('2025-01-10'),
        lastReviewAt: new Date('2025-01-04')
      };
      
      // Failed attempt
      const q = deriveQualityScore({
        isCorrect: false,
        exerciseType: 'translate_write',
        usedHint: false
      });
      
      expect(q).toBe(0);
      
      srs = updateSRS(srs, q, new Date('2025-01-10'));
      
      // Should reset
      expect(srs.repetitions).toBe(0);
      expect(srs.intervalDays).toBe(1);
      expect(srs.consecutiveFails).toBe(1);
    });
  });
  
  describe('Session building with SRS and stage gating', () => {
    test('session selects appropriate items and exercises', () => {
      const now = new Date('2025-01-10T12:00:00Z');
      
      // Create mock vocabulary items with various SRS states
      const items = [
        // Due items (high priority)
        {
          vocabularyItemId: 'item-1',
          _id: 'item-1',
          studyLanguageText: 'hola',
          srs: {
            repetitions: 2,
            intervalDays: 6,
            easeFactor: 2.5,
            nextReviewAt: new Date('2025-01-09'),
            lastReviewAt: new Date('2025-01-03'),
            consecutiveFails: 0
          },
          attemptsCount: 5,
          correctCount: 4,
          status: 'in_progress'
        },
        // Learning items
        {
          vocabularyItemId: 'item-2',
          _id: 'item-2',
          studyLanguageText: 'adiós',
          srs: {
            repetitions: 1,
            intervalDays: 1,
            easeFactor: 2.5,
            nextReviewAt: new Date('2025-01-11'),
            lastReviewAt: new Date('2025-01-10'),
            consecutiveFails: 0
          },
          attemptsCount: 2,
          correctCount: 1,
          status: 'in_progress'
        },
        // New items
        {
          vocabularyItemId: 'item-3',
          _id: 'item-3',
          studyLanguageText: 'gracias',
          srs: initializeSRS(),
          attemptsCount: 0,
          correctCount: 0,
          status: 'not_started'
        }
      ];
      
      // Select items for session
      const selectedItems = selectSessionItems(items, {
        sessionSize: 3,
        now
      });
      
      expect(selectedItems.length).toBe(3);
      
      // Due item should be included
      const hasDueItem = selectedItems.some(
        item => item.vocabularyItemId === 'item-1'
      );
      expect(hasDueItem).toBe(true);
      
      // Now simulate exercise selection for each item
      const recentExercises = [];
      
      for (const item of selectedItems) {
        const stage = determineVocabItemStage(item);
        
        const proficiency = {
          meaning: item.attemptsCount > 0 ? item.correctCount / item.attemptsCount : 0,
          recall: item.attemptsCount > 0 ? item.correctCount / item.attemptsCount : 0,
          listen: item.attemptsCount > 0 ? item.correctCount / item.attemptsCount : 0,
          read: item.attemptsCount > 0 ? item.correctCount / item.attemptsCount : 0,
          speak: item.attemptsCount > 0 ? item.correctCount / item.attemptsCount : 0,
          write: 0
        };
        
        const selection = selectExerciseForItem({
          proficiency,
          currentStage: stage,
          recentExercises,
          varietyAlpha: 0.4,
          temperature: 0.7
        });
        
        recentExercises.push(selection.selectedExercise);
        
        // Verify stage constraints
        const allowedTypes = getAllowedExerciseTypesForStage(stage);
        expect(allowedTypes).toContain(selection.selectedExercise);
      }
      
      // Should have some variety
      const uniqueExercises = new Set(recentExercises);
      // With 3 items, might have 2-3 unique exercise types
      expect(uniqueExercises.size).toBeGreaterThanOrEqual(1);
    });
  });
  
  describe('Stage progression affects exercise selection', () => {
    test('beginner (stage 1) gets only basic exercises', () => {
      const vocabProgress = {
        attemptsCount: 2,
        correctCount: 1,
        incorrectCount: 1,
        status: 'in_progress'
      };
      
      const stage = determineVocabItemStage(vocabProgress);
      expect(stage).toBe(1);
      
      const allowedTypes = getAllowedExerciseTypesForStage(stage);
      expect(allowedTypes).toEqual([
        'read_translate',
        'listen_translate',
        'repeat_after_me'
      ]);
    });
    
    test('intermediate (stage 2) gets more exercise types', () => {
      const vocabProgress = {
        attemptsCount: 8,
        correctCount: 6,
        incorrectCount: 2,
        status: 'in_progress'
      };
      
      const stage = determineVocabItemStage(vocabProgress);
      expect(stage).toBe(2);
      
      const allowedTypes = getAllowedExerciseTypesForStage(stage);
      expect(allowedTypes.length).toBeGreaterThan(3);
      expect(allowedTypes).toContain('translate_speak');
      expect(allowedTypes).toContain('read_out_loud');
    });
    
    test('advanced (stage 3) gets all exercise types', () => {
      const vocabProgress = {
        attemptsCount: 10,
        correctCount: 9,
        incorrectCount: 1,
        status: 'mastered'
      };
      
      const stage = determineVocabItemStage(vocabProgress);
      expect(stage).toBe(3);
      
      const allowedTypes = getAllowedExerciseTypesForStage(stage);
      expect(allowedTypes.length).toBe(7);
      expect(allowedTypes).toContain('translate_write');
      expect(allowedTypes).toContain('transcribe');
    });
  });
  
  describe('Variety penalty in action', () => {
    test('prevents exercise type spam within session', () => {
      const proficiency = {
        meaning: 0.5,
        recall: 0.5,
        listen: 0.5,
        read: 0.5,
        speak: 0.5,
        write: 0.5
      };
      
      const recentExercises = [];
      const exerciseCounts = {};
      
      // Build 20 exercises
      for (let i = 0; i < 20; i++) {
        const selection = selectExerciseForItem({
          proficiency,
          currentStage: 2,
          recentExercises,
          varietyAlpha: 0.4,
          temperature: 0.7
        });
        
        recentExercises.push(selection.selectedExercise);
        exerciseCounts[selection.selectedExercise] = 
          (exerciseCounts[selection.selectedExercise] || 0) + 1;
      }
      
      // Check that no single exercise type dominates
      const maxCount = Math.max(...Object.values(exerciseCounts));
      const totalCount = Object.values(exerciseCounts).reduce((a, b) => a + b, 0);
      
      // No exercise should be more than 50% of the total (with variety penalty)
      expect(maxCount / totalCount).toBeLessThan(0.5);
      
      // Should have multiple exercise types
      expect(Object.keys(exerciseCounts).length).toBeGreaterThan(2);
    });
  });
  
  describe('Quality score derivation from different exercise types', () => {
    test('comprehension exercises max out at q=4', () => {
      const comprehensionTypes = [
        'read_translate',
        'listen_translate',
        'repeat_after_me'
      ];
      
      for (const exerciseType of comprehensionTypes) {
        const q = deriveQualityScore({
          isCorrect: true,
          exerciseType,
          confidence: 1.0 // Perfect confidence
        });
        
        expect(q).toBeLessThanOrEqual(4);
      }
    });
    
    test('production exercises can achieve q=5', () => {
      const productionTypes = [
        'translate_speak',
        'read_out_loud',
        'translate_write',
        'transcribe'
      ];
      
      for (const exerciseType of productionTypes) {
        const q = deriveQualityScore({
          isCorrect: true,
          exerciseType,
          confidence: 1.0 // Perfect confidence
        });
        
        expect(q).toBe(5);
      }
    });
  });
});
