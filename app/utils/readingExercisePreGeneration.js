/**
 * Utility functions for pre-generating reading exercises
 * This allows reading exercises to be generated in advance, reducing wait time for students
 */

import ReadingExerciseProgress from '../models/assignments/ReadingExerciseProgress.js';
import Assignment from '../models/assignments/assignments.js';
import BotService from '../services/botService.js';

/**
 * Pre-generate the next reading exercise for a student
 * @param {string} studentId - The student's ID
 * @param {string} assignmentId - The assignment ID
 * @param {string} studyLanguage - Study language code (e.g., 'fr', 'es')
 * @param {string} uiLanguage - UI language code (e.g., 'en', 'de')
 * @returns {Promise<boolean>} - True if pre-generation was successful
 */
export async function preGenerateReadingExercise(studentId, assignmentId, studyLanguage, uiLanguage) {
  try {
    console.log('[PreGeneration] Starting pre-generation for reading exercise', {
      studentId,
      assignmentId,
      studyLanguage,
      uiLanguage
    });

    // Get or create progress document
    const progress = await ReadingExerciseProgress.getOrCreate(studentId, assignmentId);

    // Check if there's already valid pre-generated content
    if (progress.hasValidPreGenerated()) {
      console.log('[PreGeneration] Valid pre-generated content already exists, skipping');
      return true;
    }

    // Get assignment vocabulary
    const assignment = await Assignment.findById(assignmentId);
    if (!assignment || !assignment.vocabulary || assignment.vocabulary.length === 0) {
      console.warn('[PreGeneration] Assignment not found or has no vocabulary');
      return false;
    }

    const vocabularyItems = assignment.vocabulary;
    const difficultyLevel = progress.currentDifficultyLevel;

    console.log('[PreGeneration] Generating content', {
      vocabCount: vocabularyItems.length,
      difficultyLevel
    });

    // Initialize bot service
    const botService = new BotService();
    botService.uiLanguage = uiLanguage;
    botService.studyLanguage = studyLanguage;

    // Generate reading text
    const readingText = await botService.generateReadingText(vocabularyItems, difficultyLevel);

    // Generate questions
    const numQuestions = Math.min(3 + Math.floor(difficultyLevel / 2), 5); // 3-5 questions
    const questions = await generateQuestions(
      readingText,
      difficultyLevel,
      numQuestions,
      studyLanguage,
      botService
    );

    // Store pre-generated content
    const vocabIds = vocabularyItems.map(item => item._id);
    progress.storePreGenerated(readingText, questions, difficultyLevel, vocabIds);
    await progress.save();

    console.log('[PreGeneration] Pre-generation completed successfully', {
      textLength: readingText.split(/\s+/).length,
      questionsCount: questions.length,
      difficultyLevel
    });

    return true;
  } catch (error) {
    console.error('[PreGeneration] Error pre-generating reading exercise:', error);
    return false;
  }
}

/**
 * Generate comprehension questions for a reading text
 * @param {string} readingText - The reading text
 * @param {number} difficultyLevel - Difficulty level (1-5)
 * @param {number} numQuestions - Number of questions to generate
 * @param {string} studyLanguage - Study language code
 * @param {BotService} botService - BotService instance
 * @returns {Promise<Array>} - Array of questions
 */
async function generateQuestions(readingText, difficultyLevel, numQuestions, studyLanguage, botService) {
  const questionsPrompt = `You are helping a language student practice reading comprehension.

Reading Text:
"""
${readingText}
"""

Generate exactly ${numQuestions} comprehension questions about this text IN ${studyLanguage.toUpperCase()}. Each question should:
1. Test understanding of the text
2. Be answerable based on the text content
3. Target different parts of the text
4. Be appropriate for difficulty level ${difficultyLevel} (1=beginner, 5=advanced)
5. BE WRITTEN ENTIRELY IN ${studyLanguage.toUpperCase()}

Return ONLY valid JSON in this exact format:
[
  {
    "id": "q1",
    "question": "What is...",
    "relatedSectionIndex": 0
  }
]`;

  const questionsResponse = await botService.chatModel.invoke([
    { 
      role: "system", 
      content: `You are a language learning assistant. Always respond with valid JSON only. Generate all questions in ${studyLanguage}.` 
    },
    { role: "user", content: questionsPrompt }
  ]);

  let questions;
  try {
    const content = questionsResponse.content.trim();
    const jsonMatch = content.match(/\[[\s\S]*\]/);
    questions = JSON.parse(jsonMatch ? jsonMatch[0] : content);
  } catch (parseError) {
    console.error("[PreGeneration] Failed to parse questions, using fallback:", parseError);
    // Fallback questions
    questions = [
      { id: "q1", question: "What is the main idea of this text?", relatedSectionIndex: 0 },
      { id: "q2", question: "Can you describe what happened in the text?", relatedSectionIndex: 0 },
      { id: "q3", question: "What did you learn from reading this?", relatedSectionIndex: 0 }
    ];
  }

  return questions;
}
