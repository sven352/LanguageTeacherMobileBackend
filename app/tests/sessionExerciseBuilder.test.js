/**
 * Integration Test for SessionExerciseBuilder
 * 
 * Tests the complete flow of exercise generation using the scoring system
 */

import SessionExerciseBuilder from '../services/SessionExerciseBuilder.js';
import { determineStudentStage } from '../utils/exerciseScoringIntegration.js';

// Mock vocabulary items
const mockVocabularyItems = [
  {
    _id: '507f1f77bcf86cd799439011',
    studyLanguageText: 'bonjour',
    studyLanguageAudio: null,
    translationText: 'hello',
    translationAudio: null,
    category: 'mandatory',
    itemType: 'word'
  },
  {
    _id: '507f1f77bcf86cd799439012',
    studyLanguageText: 'merci',
    studyLanguageAudio: null,
    translationText: 'thank you',
    translationAudio: null,
    category: 'mandatory',
    itemType: 'word'
  },
  {
    _id: '507f1f77bcf86cd799439013',
    studyLanguageText: 'au revoir',
    studyLanguageAudio: null,
    translationText: 'goodbye',
    translationAudio: null,
    category: 'optional',
    itemType: 'word'
  }
];

// Mock student progress (beginner)
const mockProgressBeginner = {
  vocabularyProgress: [],
  overallProgress: {
    totalItems: 3,
    masteredItems: 0,
    inProgressItems: 0,
    notStartedItems: 3
  }
};

// Mock student progress (intermediate)
const mockProgressIntermediate = {
  vocabularyProgress: [
    {
      vocabularyItemId: '507f1f77bcf86cd799439011',
      status: 'in_progress',
      attemptsCount: 5,
      correctCount: 3,
      incorrectCount: 2,
      exerciseTypePerformance: new Map([
        ['read_translate', { attempts: 3, correct: 2, lastAttempt: new Date() }],
        ['listen_translate', { attempts: 2, correct: 1, lastAttempt: new Date() }]
      ])
    }
  ],
  overallProgress: {
    totalItems: 3,
    masteredItems: 0,
    inProgressItems: 1,
    notStartedItems: 2
  }
};

describe('SessionExerciseBuilder Integration', () => {
  
  test('should build exercises for beginner student', async () => {
    const builder = new SessionExerciseBuilder('fr', 'en', { userId: 'test-user' });
    
    const exercises = await builder.buildExercises(
      mockVocabularyItems,
      mockProgressBeginner
    );
    
    // Should generate one exercise per vocab item
    expect(exercises.length).toBe(3);
    
    // All exercises should have required fields
    exercises.forEach(ex => {
      expect(ex).toHaveProperty('vocabularyItemId');
      expect(ex).toHaveProperty('exercise_session_id');
      expect(ex).toHaveProperty('task');
      expect(ex).toHaveProperty('exerciseType');
      expect(ex).toHaveProperty('inputModality');
      expect(ex).toHaveProperty('outputModality');
      expect(ex).toHaveProperty('answer');
      
      // Beginner exercises should be from stage 1
      expect(['read_translate', 'listen_translate', 'repeat_after_me'])
        .toContain(ex.exerciseType);
    });
  }, 10000);
  
  test('should build exercises for intermediate student', async () => {
    const builder = new SessionExerciseBuilder('fr', 'en', { userId: 'test-user' });
    
    const exercises = await builder.buildExercises(
      mockVocabularyItems,
      mockProgressIntermediate
    );
    
    expect(exercises.length).toBe(3);
    
    // Stage should be determined from progress
    const stage = determineStudentStage(mockProgressIntermediate);
    expect(stage).toBeGreaterThanOrEqual(1);
    
    exercises.forEach(ex => {
      expect(ex.exerciseType).toBeDefined();
      // Exercises should be valid types
      expect([
        'read_translate',
        'listen_translate',
        'repeat_after_me',
        'translate_speak',
        'read_out_loud',
        'translate_write',
        'transcribe'
      ]).toContain(ex.exerciseType);
    });
  }, 10000);
  
  test('should generate correct modalities for each exercise type', async () => {
    const builder = new SessionExerciseBuilder('fr', 'en', { userId: 'test-user' });
    
    const exercises = await builder.buildExercises(
      mockVocabularyItems,
      mockProgressBeginner
    );
    
    exercises.forEach(ex => {
      switch (ex.exerciseType) {
        case 'read_translate':
          expect(ex.inputModality).toBe('text');
          expect(ex.outputModality).toBe('choices');
          break;
        case 'listen_translate':
          expect(ex.inputModality).toBe('audio');
          expect(ex.outputModality).toBe('choices');
          break;
        case 'repeat_after_me':
          expect(ex.inputModality).toBe('audio');
          expect(ex.outputModality).toBe('audio');
          break;
        case 'translate_speak':
          expect(ex.inputModality).toBe('text');
          expect(ex.outputModality).toBe('audio');
          break;
        case 'read_out_loud':
          expect(ex.inputModality).toBe('text');
          expect(ex.outputModality).toBe('audio');
          break;
        case 'translate_write':
          expect(ex.inputModality).toBe('text');
          expect(ex.outputModality).toBe('keyboard');
          break;
        case 'transcribe':
          expect(ex.inputModality).toBe('audio');
          expect(ex.outputModality).toBe('keyboard');
          break;
      }
    });
  }, 10000);
  
  test('should apply skill weights correctly', async () => {
    const skillWeights = {
      speak: 2.0,  // Emphasize speaking
      write: 0.3   // De-emphasize writing
    };
    
    const builder = new SessionExerciseBuilder('fr', 'en', { 
      userId: 'test-user',
      skillWeights
    });
    
    const exercises = await builder.buildExercises(
      mockVocabularyItems,
      mockProgressBeginner
    );
    
    // With speaking emphasis, should get more speaking exercises
    const speakingExercises = exercises.filter(ex => 
      ['repeat_after_me', 'translate_speak', 'read_out_loud'].includes(ex.exerciseType)
    );
    
    const writingExercises = exercises.filter(ex =>
      ['translate_write', 'transcribe'].includes(ex.exerciseType)
    );
    
    // Should have speaking exercises (stage 1 has repeat_after_me)
    expect(speakingExercises.length).toBeGreaterThan(0);
    
    // Should have fewer or no writing exercises at stage 1
    // (translate_write and transcribe are stage 3)
    expect(writingExercises.length).toBeLessThanOrEqual(speakingExercises.length);
  }, 10000);
  
  test('should handle vocabulary items with no progress data', async () => {
    const builder = new SessionExerciseBuilder('fr', 'en', { userId: 'test-user' });
    
    const exercises = await builder.buildExercises(
      mockVocabularyItems,
      null  // No progress data
    );
    
    expect(exercises.length).toBe(3);
    
    // Should default to beginner exercises
    exercises.forEach(ex => {
      expect(ex.exerciseType).toBeDefined();
      expect(ex.inputModality).toBeDefined();
      expect(ex.outputModality).toBeDefined();
    });
  }, 10000);
  
  test('should generate answer options for multiple choice', async () => {
    const builder = new SessionExerciseBuilder('fr', 'en', { userId: 'test-user' });
    
    const exercises = await builder.buildExercises(
      mockVocabularyItems,
      mockProgressBeginner
    );
    
    exercises.forEach(ex => {
      if (ex.outputModality === 'choices') {
        expect(ex.answerOptions).toBeDefined();
        expect(Array.isArray(ex.answerOptions)).toBe(true);
        expect(ex.answerOptions.length).toBeGreaterThanOrEqual(2);
        // Should include the correct answer
        expect(ex.answerOptions).toContain(ex.answer);
      }
    });
  }, 10000);
});

// Manual test helper (not a Jest test)
export async function testSessionBuilderManually() {
  console.log('\n=== Manual SessionExerciseBuilder Test ===\n');
  
  const builder = new SessionExerciseBuilder('fr', 'en', { userId: 'test-user' });
  
  try {
    const exercises = await builder.buildExercises(
      mockVocabularyItems,
      mockProgressBeginner
    );
    
    console.log(`Generated ${exercises.length} exercises:\n`);
    
    exercises.forEach((ex, i) => {
      console.log(`${i + 1}. ${ex.exerciseType}`);
      console.log(`   Vocab: "${ex.answer}" (ID: ${ex.vocabularyItemId})`);
      console.log(`   Input: ${ex.inputModality}, Output: ${ex.outputModality}`);
      console.log(`   Task: ${ex.task}`);
      if (ex.answerOptions) {
        console.log(`   Options: ${ex.answerOptions.join(', ')}`);
      }
      console.log('');
    });
    
    console.log('✅ Test completed successfully!\n');
  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Uncomment to run manual test:
// testSessionBuilderManually();
