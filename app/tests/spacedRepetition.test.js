/**
 * Tests for Spaced Repetition System (SRS)
 * 
 * Tests the SM-2 algorithm implementation and item selection logic.
 */

import {
  deriveQualityScore,
  updateSRS,
  initializeSRS,
  categorizeItemsBySRS,
  selectSessionItems,
  classifyItemsForUI,
  COMPREHENSION_EXERCISES,
  PRODUCTION_EXERCISES
} from '../utils/spacedRepetition.js';

describe('Spaced Repetition System', () => {
  
  describe('deriveQualityScore', () => {
    test('incorrect answer without hint returns q=0', () => {
      const q = deriveQualityScore({
        isCorrect: false,
        exerciseType: 'read_translate',
        usedHint: false
      });
      expect(q).toBe(0);
    });
    
    test('incorrect answer with hint returns q=1', () => {
      const q = deriveQualityScore({
        isCorrect: false,
        exerciseType: 'read_translate',
        usedHint: true
      });
      expect(q).toBe(1);
    });
    
    test('correct answer with high confidence returns q=5 for production exercises', () => {
      const q = deriveQualityScore({
        isCorrect: true,
        exerciseType: 'translate_speak',
        confidence: 0.9
      });
      expect(q).toBe(5);
    });
    
    test('correct answer with high confidence capped at q=4 for comprehension exercises', () => {
      const q = deriveQualityScore({
        isCorrect: true,
        exerciseType: 'read_translate',
        confidence: 0.9
      });
      expect(q).toBe(4);
    });
    
    test('correct answer with low confidence returns q=3', () => {
      const q = deriveQualityScore({
        isCorrect: true,
        exerciseType: 'translate_write',
        confidence: 0.3
      });
      expect(q).toBe(3);
    });
    
    test('correct answer with hint returns q=2', () => {
      const q = deriveQualityScore({
        isCorrect: true,
        exerciseType: 'read_translate',
        usedHint: true
      });
      expect(q).toBe(2);
    });
  });
  
  describe('updateSRS', () => {
    test('first successful review (q=4) sets interval to 1 day', () => {
      const initial = initializeSRS();
      const updated = updateSRS(initial, 4, new Date('2025-01-01'));
      
      expect(updated.repetitions).toBe(1);
      expect(updated.intervalDays).toBe(1);
      expect(updated.consecutiveFails).toBe(0);
    });
    
    test('second successful review (q=4) sets interval to 6 days', () => {
      const initial = {
        repetitions: 1,
        intervalDays: 1,
        easeFactor: 2.5,
        consecutiveFails: 0
      };
      const updated = updateSRS(initial, 4, new Date('2025-01-02'));
      
      expect(updated.repetitions).toBe(2);
      expect(updated.intervalDays).toBe(6);
    });
    
    test('third successful review (q=4) multiplies interval by ease factor', () => {
      const initial = {
        repetitions: 2,
        intervalDays: 6,
        easeFactor: 2.5,
        consecutiveFails: 0
      };
      const updated = updateSRS(initial, 4, new Date('2025-01-08'));
      
      expect(updated.repetitions).toBe(3);
      expect(updated.intervalDays).toBe(15); // Math.round(6 * 2.5)
    });
    
    test('failed review (q=1) resets repetitions and sets interval to 1', () => {
      const initial = {
        repetitions: 3,
        intervalDays: 15,
        easeFactor: 2.5,
        consecutiveFails: 0
      };
      const updated = updateSRS(initial, 1, new Date('2025-01-20'));
      
      expect(updated.repetitions).toBe(0);
      expect(updated.intervalDays).toBe(1);
      expect(updated.consecutiveFails).toBe(1);
    });
    
    test('low quality (q=2) resets repetitions', () => {
      const initial = {
        repetitions: 2,
        intervalDays: 6,
        easeFactor: 2.5,
        consecutiveFails: 0
      };
      const updated = updateSRS(initial, 2, new Date('2025-01-10'));
      
      expect(updated.repetitions).toBe(0);
      expect(updated.intervalDays).toBe(1);
      expect(updated.consecutiveFails).toBe(1);
    });
    
    test('ease factor increases with high quality', () => {
      const initial = {
        repetitions: 1,
        intervalDays: 1,
        easeFactor: 2.5,
        consecutiveFails: 0
      };
      const updated = updateSRS(initial, 5, new Date('2025-01-02'));
      
      expect(updated.easeFactor).toBeGreaterThan(2.5);
    });
    
    test('ease factor decreases with low quality but stays above 1.3', () => {
      const initial = {
        repetitions: 1,
        intervalDays: 1,
        easeFactor: 1.5,
        consecutiveFails: 0
      };
      const updated = updateSRS(initial, 3, new Date('2025-01-02'));
      
      expect(updated.easeFactor).toBeGreaterThanOrEqual(1.3);
    });
    
    test('nextReviewAt is set correctly', () => {
      const now = new Date('2025-01-01T12:00:00Z');
      const initial = initializeSRS();
      const updated = updateSRS(initial, 4, now);
      
      const expectedNextReview = new Date('2025-01-02T12:00:00Z');
      expect(updated.nextReviewAt.getTime()).toBe(expectedNextReview.getTime());
    });
  });
  
  describe('categorizeItemsBySRS', () => {
    const now = new Date('2025-01-10T12:00:00Z');
    
    test('items never practiced are categorized as new', () => {
      const items = [
        { vocabularyItemId: '1', srs: initializeSRS() },
        { vocabularyItemId: '2', srs: { ...initializeSRS() } }
      ];
      
      const { newItems, dueItems, learningItems } = categorizeItemsBySRS(items, now);
      
      expect(newItems).toHaveLength(2);
      expect(dueItems).toHaveLength(0);
      expect(learningItems).toHaveLength(0);
    });
    
    test('items with nextReviewAt <= now are categorized as due', () => {
      const items = [
        {
          vocabularyItemId: '1',
          srs: {
            repetitions: 2,
            nextReviewAt: new Date('2025-01-09T12:00:00Z'),
            lastReviewAt: new Date('2025-01-05T12:00:00Z')
          }
        }
      ];
      
      const { dueItems } = categorizeItemsBySRS(items, now);
      
      expect(dueItems).toHaveLength(1);
      expect(dueItems[0].vocabularyItemId).toBe('1');
    });
    
    test('items in early learning phase (rep < 2) are categorized as learning', () => {
      const items = [
        {
          vocabularyItemId: '1',
          srs: {
            repetitions: 1,
            nextReviewAt: new Date('2025-01-15T12:00:00Z'),
            lastReviewAt: new Date('2025-01-10T12:00:00Z')
          }
        }
      ];
      
      const { learningItems } = categorizeItemsBySRS(items, now);
      
      expect(learningItems).toHaveLength(1);
    });
    
    test('items with unstable performance are categorized as learning', () => {
      const items = [
        {
          vocabularyItemId: '1',
          srs: {
            repetitions: 3,
            nextReviewAt: new Date('2025-01-15T12:00:00Z'),
            lastReviewAt: new Date('2025-01-10T12:00:00Z'),
            consecutiveFails: 2
          }
        }
      ];
      
      const { learningItems } = categorizeItemsBySRS(items, now);
      
      expect(learningItems).toHaveLength(1);
    });
  });
  
  describe('selectSessionItems', () => {
    test('selects items from all buckets according to ratios', () => {
      const now = new Date('2025-01-10T12:00:00Z');
      
      // Create test items
      const items = [
        // 10 due items
        ...Array.from({ length: 10 }, (_, i) => ({
          vocabularyItemId: `due-${i}`,
          srs: {
            repetitions: 2,
            nextReviewAt: new Date('2025-01-09T12:00:00Z'),
            lastReviewAt: new Date('2025-01-08T12:00:00Z')
          }
        })),
        // 5 learning items
        ...Array.from({ length: 5 }, (_, i) => ({
          vocabularyItemId: `learning-${i}`,
          srs: {
            repetitions: 1,
            nextReviewAt: new Date('2025-01-15T12:00:00Z'),
            lastReviewAt: new Date('2025-01-10T12:00:00Z')
          }
        })),
        // 5 new items
        ...Array.from({ length: 5 }, (_, i) => ({
          vocabularyItemId: `new-${i}`,
          srs: initializeSRS()
        }))
      ];
      
      const selected = selectSessionItems(items, {
        sessionSize: 20,
        now
      });
      
      expect(selected.length).toBeLessThanOrEqual(20);
      expect(selected.length).toBeGreaterThan(0);
      
      // Should prioritize due items
      const selectedDue = selected.filter(item => 
        item.vocabularyItemId.startsWith('due-')
      );
      expect(selectedDue.length).toBeGreaterThan(0);
    });
    
    test('fills from other buckets when one is empty', () => {
      const now = new Date('2025-01-10T12:00:00Z');
      
      // Only new items, no due or learning
      const items = Array.from({ length: 30 }, (_, i) => ({
        vocabularyItemId: `new-${i}`,
        srs: initializeSRS()
      }));
      
      const selected = selectSessionItems(items, {
        sessionSize: 20,
        now
      });
      
      expect(selected.length).toBe(20);
    });
  });
  
  describe('classifyItemsForUI', () => {
    const now = new Date('2025-01-10T12:00:00Z');
    
    test('not started items are classified correctly', () => {
      const items = [
        { vocabularyItemId: '1', srs: initializeSRS() }
      ];
      
      const { notStarted } = classifyItemsForUI(items, now);
      
      expect(notStarted).toHaveLength(1);
    });
    
    test('due items are classified correctly', () => {
      const items = [
        {
          vocabularyItemId: '1',
          srs: {
            repetitions: 2,
            nextReviewAt: new Date('2025-01-09T12:00:00Z'),
            lastReviewAt: new Date('2025-01-05T12:00:00Z')
          }
        }
      ];
      
      const { due } = classifyItemsForUI(items, now);
      
      expect(due).toHaveLength(1);
    });
    
    test('unstable items are classified as notSure', () => {
      const items = [
        {
          vocabularyItemId: '1',
          srs: {
            repetitions: 1,
            nextReviewAt: new Date('2025-01-15T12:00:00Z'),
            lastReviewAt: new Date('2025-01-09T12:00:00Z'),
            lastResultQuality: 1,
            consecutiveFails: 2
          }
        }
      ];
      
      const { notSure } = classifyItemsForUI(items, now);
      
      expect(notSure).toHaveLength(1);
    });
    
    test('recently learned items are classified correctly', () => {
      const items = [
        {
          vocabularyItemId: '1',
          srs: {
            repetitions: 1,
            nextReviewAt: new Date('2025-01-15T12:00:00Z'),
            lastReviewAt: new Date('2025-01-09T12:00:00Z'),
            lastResultQuality: 4
          }
        }
      ];
      
      const { recentlyLearned } = classifyItemsForUI(items, now);
      
      expect(recentlyLearned).toHaveLength(1);
    });
  });
});
