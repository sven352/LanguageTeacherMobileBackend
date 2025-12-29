# SRS Quick Reference Guide

Quick reference for developers working with the Spaced Repetition System.

## Quick Start

### Enable SRS for a Practice Session

```javascript
import SessionExerciseBuilder from './services/SessionExerciseBuilder.js';

const builder = new SessionExerciseBuilder(studyLanguage, knownLanguage, {
  userId: studentId,
  skillWeights: {},
  studentSkillPrefs: {}
});

// Build exercises with SRS enabled
const exercises = await builder.buildExercises(
  vocabularyItems,
  studentProgress,
  {
    useSRS: true,          // Enable SRS item selection
    sessionSize: 20,       // Target number of exercises
    varietyAlpha: 0.4,     // Variety penalty (0-1)
    temperature: 0.7       // Softmax temperature
  }
);
```

### Update SRS After Exercise

```javascript
// In evaluateAssignmentAnswer handler
await studentProgress.updateSRSState(
  vocabularyItemId,
  isCorrect,
  exerciseType,
  {
    confidence: 0.8,      // Optional: 0-1 scale
    usedHint: false,      // Optional: whether hint was used
    timeSpentSeconds: 15  // Optional: time spent
  }
);

await studentProgress.save();
```

### Get UI Buckets

```javascript
import { getClassifiedVocabularyForUI } from './utils/assignmentProgressHelpers.js';

const classified = await getClassifiedVocabularyForUI(
  studentId,
  assignmentId,
  assignment
);

console.log(classified.summary);
// { total: 50, due: 10, notSure: 5, recentlyLearned: 8, notStarted: 27 }
```

## Key Functions

### SRS Functions (`utils/spacedRepetition.js`)

```javascript
import {
  deriveQualityScore,    // Map exercise result to quality (0-5)
  updateSRS,             // Update SRS state using SM-2
  initializeSRS,         // Create initial SRS state
  selectSessionItems,    // Select items for session
  categorizeItemsBySRS,  // Categorize items by SRS state
  classifyItemsForUI     // Classify for UI buckets
} from './utils/spacedRepetition.js';

// Example: Derive quality
const q = deriveQualityScore({
  isCorrect: true,
  exerciseType: 'translate_speak',
  confidence: 0.85
});

// Example: Update SRS
const newState = updateSRS(currentState, q, new Date());
```

### Exercise Selection (`utils/exerciseSelection.js`)

```javascript
import {
  getAllowedExerciseTypesForStage,  // Get allowed types for stage
  selectExerciseForItem,             // Select exercise with all features
  countRecentExerciseTypes,          // Count recent exercise usage
  applyVarietyPenalty               // Apply variety penalty to scores
} from './utils/exerciseSelection.js';

// Example: Select exercise
const selection = selectExerciseForItem({
  proficiency: { meaning: 0.5, recall: 0.3, ... },
  currentStage: 2,
  recentExercises: ['read_translate', 'listen_translate'],
  varietyAlpha: 0.4,
  temperature: 0.7
});

console.log(selection.selectedExercise);  // 'translate_speak'
console.log(selection.probabilities);      // { read_translate: 0.15, ... }
```

### Progress Helpers (`utils/assignmentProgressHelpers.js`)

```javascript
import {
  getClassifiedVocabularyForUI,  // Get UI buckets
  getDueItemsForStudent,          // Get due items
  getAssignmentSummary,           // Get summary stats
  getSRSAnalytics                 // Get detailed analytics
} from './utils/assignmentProgressHelpers.js';

// Example: Get analytics
const analytics = await getSRSAnalytics(studentId, assignmentId);
console.log(analytics.itemsByInterval);
// { '0-1': 5, '1-7': 15, '7-30': 20, '30+': 10 }
```

## Configuration Cheat Sheet

| Parameter | Default | Range | Description |
|-----------|---------|-------|-------------|
| `sessionSize` | 20 | 5-50 | Number of exercises per session |
| `ratios.due` | 0.65 | 0-1 | % of session from due items |
| `ratios.learning` | 0.25 | 0-1 | % of session from learning items |
| `ratios.new` | 0.10 | 0-1 | % of session from new items |
| `varietyAlpha` | 0.4 | 0-1 | Variety penalty strength |
| `temperature` | 0.7 | 0.1-2.0 | Softmax temperature |

## Quality Score Mapping

| isCorrect | confidence | usedHint | exerciseType | Quality (q) |
|-----------|------------|----------|--------------|-------------|
| false | - | false | any | 0 |
| false | - | true | any | 1 |
| true | - | true | any | 2 |
| true | 0-0.4 | false | any | 3 |
| true | 0.4-0.7 | false | any | 4 |
| true | 0.7-1.0 | false | comprehension | 4 (capped) |
| true | 0.7-1.0 | false | production | 5 |

**Comprehension**: read_translate, listen_translate, repeat_after_me  
**Production**: translate_speak, read_out_loud, translate_write, transcribe

## Stage Progression

| Stage | Accuracy | Attempts | Allowed Exercises |
|-------|----------|----------|-------------------|
| 1 | <60% OR <5 attempts | Any | 3 basic types |
| 2 | 60-80% with 5+ attempts | 5+ | 5 types |
| 3 | ≥80% with 8+ attempts OR mastered | 8+ | All 7 types |

## SRS State Fields

```javascript
{
  repetitions: 0,           // Number of successful reviews (q>=3)
  intervalDays: 0,          // Days until next review
  easeFactor: 2.5,          // Difficulty (1.3-3.0+)
  nextReviewAt: null,       // Due date
  lastReviewAt: null,       // Last practice date
  lastResultQuality: null,  // Last q value (0-5)
  consecutiveFails: 0       // Count of q<3 in a row
}
```

## UI Bucket Logic

```javascript
// Due
nextReviewAt <= now

// Not Sure
nextReviewAt > now AND (
  lastResultQuality <= 2 OR
  consecutiveFails >= 2 OR
  easeFactor < 1.7
)

// Recently Learned
repetitions >= 1 AND
lastReviewAt within 48 hours AND
nextReviewAt > now

// Not Started
repetitions === 0 AND
lastReviewAt === null
```

## Common Patterns

### Check if Item is Due

```javascript
const isDue = item.srs?.nextReviewAt && 
              item.srs.nextReviewAt <= new Date();
```

### Check Stage for Item

```javascript
import { determineVocabItemStage } from './utils/exerciseScoringIntegration.js';

const stage = determineVocabItemStage(vocabProgress);
const allowedTypes = getAllowedExerciseTypesForStage(stage);
```

### Manual Quality Assignment

```javascript
// For special cases where you need to manually set quality
const q = isCorrect ? 
  (exerciseType.includes('translate') ? 5 : 4) : 
  (usedHint ? 1 : 0);
```

## Debugging

### Log SRS State

```javascript
console.log('[SRS]', {
  itemId: vocabProgress.vocabularyItemId,
  reps: vocabProgress.srs?.repetitions,
  interval: vocabProgress.srs?.intervalDays,
  ease: vocabProgress.srs?.easeFactor?.toFixed(2),
  nextReview: vocabProgress.srs?.nextReviewAt,
  lastQ: vocabProgress.srs?.lastResultQuality
});
```

### Trace Exercise Selection

```javascript
const selection = selectExerciseForItem({ ... });

console.log('[Selection]', {
  stage: currentStage,
  allowed: selection.allowedTypes,
  selected: selection.selectedExercise,
  baseScore: selection.baseScores[selection.selectedExercise],
  adjustedScore: selection.adjustedScores[selection.selectedExercise],
  probability: selection.probabilities[selection.selectedExercise],
  recentCounts: selection.recentCounts
});
```

### Monitor Session Distribution

```javascript
const { dueItems, learningItems, newItems } = categorizeItemsBySRS(items);

console.log('[Session]', {
  total: items.length,
  due: dueItems.length,
  learning: learningItems.length,
  new: newItems.length,
  duePct: (dueItems.length / items.length * 100).toFixed(1) + '%'
});
```

## Testing Helpers

### Create Mock SRS State

```javascript
import { initializeSRS, updateSRS } from './utils/spacedRepetition.js';

// New item
const newState = initializeSRS();

// After 2 successful reviews
let state = initializeSRS();
state = updateSRS(state, 4, new Date('2025-01-01'));  // First success
state = updateSRS(state, 4, new Date('2025-01-02'));  // Second success
```

### Create Mock Vocab Progress

```javascript
const mockProgress = {
  vocabularyItemId: 'test-123',
  attemptsCount: 10,
  correctCount: 8,
  incorrectCount: 2,
  status: 'in_progress',
  srs: {
    repetitions: 2,
    intervalDays: 6,
    easeFactor: 2.5,
    nextReviewAt: new Date('2025-01-10'),
    lastReviewAt: new Date('2025-01-04'),
    lastResultQuality: 4,
    consecutiveFails: 0
  }
};
```

## Performance Tips

1. **Batch SRS Updates**: Update all items in a session, then save once
2. **Index nextReviewAt**: Add DB index for efficient due item queries
3. **Cache Stage Calculations**: Stage rarely changes mid-session
4. **Limit Session Size**: 20-30 items optimal for variety penalty
5. **Async Item Selection**: Can parallelize item selection if needed

## Troubleshooting

**Problem**: All items showing as "new"
- Check that `updateSRSState()` is being called after exercises
- Verify `studentProgress.save()` is being called
- Ensure schema includes SRS subdocument

**Problem**: Same exercise type repeating
- Verify `recentExercises` is being tracked across session
- Check `varietyAlpha` > 0
- Ensure `temperature` isn't too low (<0.1)

**Problem**: No exercises for stage
- Check stage is calculated correctly for the item
- Verify proficiency profile has valid values
- Ensure allowed exercises for stage has valid types

**Problem**: nextReviewAt not updating
- Verify quality score is being calculated
- Check that `updateSRS()` is being called
- Ensure time is being passed correctly

## Resources

- Full Documentation: `backend/SRS_IMPLEMENTATION.md`
- Tests: `backend/app/tests/spacedRepetition.test.js`
- Example Integration: `backend/app/tests/srsIntegration.test.js`

---

**Quick Links:**
- [SM-2 Algorithm Explanation](https://en.wikipedia.org/wiki/SuperMemo#SM-2_algorithm)
- [Softmax Temperature](https://cs.stackexchange.com/questions/79241/what-is-temperature-in-lstm-and-neural-networks-generally)
