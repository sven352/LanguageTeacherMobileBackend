# Spaced Repetition System (SRS) & Improved Exercise Selection

This document describes the comprehensive implementation of spaced repetition and improved exercise selection for the LingoLabs vocabulary learning system.

## Overview

The system combines three major components:

1. **Spaced Repetition System (SRS)**: SM-2 algorithm to determine *when* to review each vocabulary item
2. **Improved Exercise Selection**: Stage gating, variety penalty, and softmax sampling to determine *how* to practice
3. **Integration**: Seamless integration with existing `StudentAssignmentProgress`, `SessionExerciseBuilder`, and socket handlers

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Practice Session Flow                     │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
                    ┌──────────────────┐
                    │ startPracticeSession │
                    └──────────────────┘
                              │
                              ▼
              ┌───────────────────────────────┐
              │  SessionExerciseBuilder       │
              │  - Select items (SRS buckets) │
              │  - Build exercises            │
              └───────────────────────────────┘
                              │
        ┌─────────────────────┼─────────────────────┐
        ▼                     ▼                     ▼
   ┌─────────┐         ┌──────────┐         ┌──────────┐
   │   Due   │         │ Learning │         │   New    │
   │  Items  │         │  Items   │         │  Items   │
   └─────────┘         └──────────┘         └──────────┘
        │                     │                     │
        └─────────────────────┼─────────────────────┘
                              ▼
              ┌───────────────────────────────┐
              │  Exercise Selection           │
              │  1. Stage-based gating        │
              │  2. Compute base scores       │
              │  3. Apply variety penalty     │
              │  4. Softmax sampling          │
              └───────────────────────────────┘
                              │
                              ▼
                    ┌──────────────────┐
                    │  Build Exercise  │
                    └──────────────────┘
                              │
                              ▼
                    ┌──────────────────┐
                    │ Student Practices │
                    └──────────────────┘
                              │
                              ▼
                ┌──────────────────────────┐
                │ evaluateAssignmentAnswer │
                │  - Derive quality (q)    │
                │  - Update SRS state      │
                │  - Update progress       │
                └──────────────────────────┘
```

## Part 1: Spaced Repetition State

### Data Model

Each vocabulary item in `StudentAssignmentProgress.vocabularyProgress` now includes an `srs` subdocument:

```javascript
{
  repetitions: Number,        // Successful reviews (q >= 3)
  intervalDays: Number,       // Last assigned interval
  easeFactor: Number,         // SM-2 difficulty (starts at 2.5)
  nextReviewAt: Date,         // When item becomes "due"
  lastReviewAt: Date,         // Last review timestamp
  lastResultQuality: Number,  // 0-5 quality score
  consecutiveFails: Number    // Count of q < 3 reviews
}
```

### SM-2 Algorithm

The `updateSRS()` function implements the SM-2 algorithm:

**For successful reviews (q >= 3):**
- First success: interval = 1 day
- Second success: interval = 6 days
- Subsequent: interval = previous × easeFactor
- Increment repetitions

**For failed reviews (q < 3):**
- Reset repetitions to 0
- Set interval to 1 day
- Increment consecutiveFails

**Ease factor adjustment:**
```javascript
easeFactor = easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
easeFactor = Math.max(1.3, easeFactor)
```

### Quality Score Derivation

The `deriveQualityScore()` function maps exercise results to SM-2 quality (0-5):

| Result | Mapping | Quality (q) |
|--------|---------|-------------|
| Completely wrong | No hint | 0 |
| Wrong | With hint | 1 |
| Correct but needed hint | Partial credit | 2 |
| Correct but hesitant | Low confidence | 3 |
| Correct, fairly confident | Medium confidence | 4 |
| Correct, very confident | High confidence | 5 |

**Exercise type caps:**
- **Comprehension exercises** (read_translate, listen_translate, repeat_after_me): Max q = 4
- **Production exercises** (translate_speak, read_out_loud, translate_write, transcribe): Max q = 5

## Part 2: Item Selection (SRS Buckets)

### Categories

Items are categorized into three buckets for session selection:

1. **Due Items** (`nextReviewAt <= now`)
   - Highest priority
   - Target: 60-70% of session

2. **Learning Items**
   - Early learning phase (repetitions < 2)
   - OR unstable performance (consecutiveFails >= 2, lastResultQuality <= 2, easeFactor < 1.7)
   - Target: 20-30% of session

3. **New Items** (`repetitions === 0` AND never reviewed)
   - Target: 10-20% of session

### Selection Algorithm

```javascript
const selected = selectSessionItems(items, {
  sessionSize: 20,
  ratios: { due: 0.65, learning: 0.25, new: 0.10 }
});
```

The function:
1. Categorizes all items by SRS state
2. Allocates target counts based on ratios
3. Fills from each bucket in priority order (due → learning → new)
4. Backfills from other buckets if targets can't be met

## Part 3: Improved Exercise Selection

### Stage-Based Gating (Hard Constraints)

Exercise types are gated by student stage, **not** softly penalized:

**Stage 1** (Beginner):
- `read_translate`
- `listen_translate`
- `repeat_after_me`

**Stage 2** (Intermediate):
- Stage 1 exercises +
- `translate_speak`
- `read_out_loud`

**Stage 3** (Advanced):
- All exercises +
- `translate_write`
- `transcribe`

### Variety Penalty

To avoid repeating the same exercise type within a session:

```javascript
adjustedScore = baseScore / (1 + alpha × recentCount)
```

- `recentCount`: How many times this type appeared in last N exercises (default N=10)
- `alpha`: Penalty coefficient (default 0.4)

**Example:**
- Base score: 1.0
- Recent count: 3
- Adjusted: 1.0 / (1 + 0.4 × 3) = 0.45

### Softmax Sampling

Instead of always picking the highest-scoring exercise, use probabilistic selection:

```javascript
probability_i = exp(score_i / T) / Σ exp(score_j / T)
```

- `T`: Temperature parameter (default 0.7)
  - Lower T (0.3-0.5): More greedy (closer to argmax)
  - Higher T (1.0-2.0): More exploratory

**Benefits:**
- Introduces controlled randomness
- Explores suboptimal but valid exercises
- Prevents deterministic patterns

### Integrated Selection Flow

```javascript
const selection = selectExerciseForItem({
  proficiency,          // Skill proficiency profile
  currentStage,         // 1, 2, or 3
  skillWeights,         // Global skill priorities
  studentSkillPrefs,    // Student preferences
  recentExercises,      // Recent exercise history
  varietyAlpha: 0.4,    // Variety penalty
  temperature: 0.7      // Softmax temperature
});
```

Steps:
1. Get allowed exercises for stage (hard gate)
2. Compute base scores using existing scoring system
3. Apply variety penalty based on recent history
4. Use softmax sampling to pick exercise
5. Return selection with diagnostic info

## Part 4: UI Buckets

Helper functions classify items for dashboard display:

### Four UI Categories

1. **"Fällig" (Due)**: `nextReviewAt <= now`

2. **"Noch nicht sicher" (Not Sure)**:
   - Not currently due
   - BUT unstable: `lastResultQuality <= 2` OR `consecutiveFails >= 2` OR `easeFactor < 1.7`

3. **"Zuletzt gelernt" (Recently Learned)**:
   - `repetitions >= 1`
   - `lastReviewAt` within 48 hours
   - `nextReviewAt > now`

4. **"Noch offen" (Not Started)**:
   - `repetitions === 0` AND `lastReviewAt` is null

### API Helper

```javascript
import { getClassifiedVocabularyForUI } from './utils/assignmentProgressHelpers.js';

const classified = await getClassifiedVocabularyForUI(studentId, assignmentId, assignment);
// Returns: { due, notSure, recentlyLearned, notStarted, summary }
```

## Part 5: Integration Points

### 1. SessionExerciseBuilder

**Modified methods:**

- `buildExercises()`: Now accepts `options` with SRS flags
  - `useSRS`: Enable SRS-based item selection
  - `sessionSize`: Target number of exercises
  - `varietyAlpha`: Variety penalty coefficient
  - `temperature`: Softmax temperature

- `buildGroupedExercises()`: Uses improved selection with variety tracking

**Usage:**

```javascript
const builder = new SessionExerciseBuilder(studyLang, knownLang, options);

// With SRS enabled
const exercises = await builder.buildExercises(vocabularyItems, studentProgress, {
  useSRS: true,
  sessionSize: 20,
  varietyAlpha: 0.4,
  temperature: 0.7
});
```

### 2. Socket Handler: evaluateAssignmentAnswer

**Enhanced to update SRS:**

```javascript
// After updating vocabulary progress
await studentProgress.updateSRSState(
  vocabularyItemId,
  isCorrect,
  exerciseType,
  {
    timeSpentSeconds,
    confidence: data.confidence,  // Optional
    usedHint: data.usedHint       // Optional
  }
);
```

**New method on StudentAssignmentProgress:**

```javascript
studentAssignmentProgressSchema.methods.updateSRSState = async function(
  vocabularyItemId,
  isCorrect,
  exerciseType,
  options = {}
) {
  // Derives quality score
  // Updates SRS state using SM-2
  // Persists changes
}
```

### 3. Frontend Changes (Optional)

Frontend can optionally pass additional data to improve quality scoring:

```javascript
socket.emit("evaluateAssignmentAnswer", {
  // ... existing fields
  confidence: 0.8,        // 0-1 scale
  usedHint: false,
  hesitation: 0.2         // 0-1 scale
});
```

## Configuration

All parameters are configurable:

**SRS Parameters:**

```javascript
// utils/spacedRepetition.js
export const DEFAULT_SESSION_SIZE = 20;
export const DEFAULT_SESSION_RATIOS = {
  due: 0.65,
  learning: 0.25,
  new: 0.10
};
```

**Exercise Selection:**

```javascript
// utils/exerciseSelection.js
export const DEFAULT_VARIETY_ALPHA = 0.4;
export const DEFAULT_TEMPERATURE = 0.7;
export const VARIETY_WINDOW_SIZE = 10;
```

**Stage Gating:**

```javascript
// utils/exerciseSelection.js
export const STAGE_ALLOWED_EXERCISES = {
  1: ['read_translate', 'listen_translate', 'repeat_after_me'],
  2: ['read_translate', 'listen_translate', 'repeat_after_me', 
      'translate_speak', 'read_out_loud'],
  3: [/* all 7 types */]
};
```

## Testing

Comprehensive test suites cover:

### 1. Spaced Repetition (`spacedRepetition.test.js`)
- Quality score derivation
- SM-2 algorithm updates
- Item categorization
- Session selection
- UI bucket classification

### 2. Exercise Selection (`exerciseSelection.test.js`)
- Stage-based gating
- Variety penalty calculation
- Softmax sampling distribution
- Integrated selection flow

### 3. Integration (`srsIntegration.test.js`)
- Complete learning cycles
- Stage progression
- Variety in sessions
- Quality score mapping by exercise type

**Run tests:**

```bash
cd backend
npm test -- spacedRepetition.test.js
npm test -- exerciseSelection.test.js
npm test -- srsIntegration.test.js
```

## Migration Notes

### Existing Data

Existing `StudentAssignmentProgress` documents will work seamlessly:
- `srs` subdocument has default values defined in schema
- On first update, SRS state is initialized automatically
- No database migration required

### Gradual Rollout

The system can be enabled gradually:

**Phase 1**: Deploy code, SRS tracking active but not used for selection
```javascript
buildExercises(items, progress, { useSRS: false })
```

**Phase 2**: Enable SRS for new sessions
```javascript
buildExercises(items, progress, { useSRS: true })
```

**Phase 3**: Monitor and tune parameters based on analytics

## Monitoring & Analytics

New analytics available:

```javascript
import { getSRSAnalytics } from './utils/assignmentProgressHelpers.js';

const analytics = await getSRSAnalytics(studentId, assignmentId);
// Returns:
// - itemsByInterval: Distribution across interval ranges
// - itemsByRepetitions: Distribution by repetition count
// - itemsByEaseFactor: Distribution of ease factors
// - upcomingReviews: Next 20 items due
```

## Benefits

1. **Optimized Review Timing**: Items reviewed just before they'd be forgotten
2. **Reduced Cognitive Load**: Focus on items that need attention
3. **Stage-Appropriate Practice**: Students only see exercises they're ready for
4. **Variety in Practice**: No repetitive exercise patterns
5. **Adaptive Difficulty**: Ease factor adjusts to individual item difficulty
6. **Long-term Retention**: Intervals grow for well-learned items
7. **Data-Driven**: All parameters tunable based on student performance data

## Future Enhancements

Possible improvements:

1. **Dynamic Session Size**: Adjust based on student performance/time
2. **Context-Aware Selection**: Consider time of day, previous errors
3. **Collaborative Filtering**: Learn from similar students' success patterns
4. **A/B Testing**: Compare SRS vs non-SRS cohorts
5. **Advanced Analytics Dashboard**: Visualize SRS state over time
6. **Mobile Notifications**: "You have 5 items due for review"
7. **Gamification**: Streaks, badges for maintaining review schedule

## References

- **SM-2 Algorithm**: Original paper by Piotr Woźniak (1987)
- **Exercise Scoring System**: See `EXERCISE_SCORING_IMPLEMENTATION.md`
- **Stage Progression**: See `STATUS_AND_LEVELS_GUIDE.md`

## Files Modified/Created

### Core Implementation
- `backend/app/models/assignments/StudentAssignmentProgress.js` - Added SRS schema & methods
- `backend/app/utils/spacedRepetition.js` - NEW: SRS logic
- `backend/app/utils/exerciseSelection.js` - NEW: Improved selection
- `backend/app/utils/assignmentProgressHelpers.js` - NEW: UI bucket helpers
- `backend/app/services/SessionExerciseBuilder.js` - Enhanced with SRS & variety
- `backend/app/sockets/chatSocketHandler.js` - Added SRS update in evaluateAssignmentAnswer

### Tests
- `backend/app/tests/spacedRepetition.test.js` - NEW: SRS tests
- `backend/app/tests/exerciseSelection.test.js` - NEW: Selection tests
- `backend/app/tests/srsIntegration.test.js` - NEW: Integration tests

### Documentation
- `backend/SRS_IMPLEMENTATION.md` - This file

## Support

For questions or issues:
1. Review this documentation
2. Check test files for usage examples
3. Examine inline code comments
4. Contact the development team

---

**Last Updated**: December 7, 2025
**Version**: 1.0.0
