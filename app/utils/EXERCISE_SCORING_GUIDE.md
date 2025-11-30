# Exercise Scoring System

A sophisticated scoring system to select the optimal exercise type for vocabulary items based on proficiency, student preferences, and learning progression.

## Overview

The system scores each available exercise type for a given vocabulary item by considering:

1. **Proficiency gaps** - Which skills need the most practice
2. **Exercise effectiveness** - How much each exercise trains each skill (gain matrix)
3. **Global priorities** - Curriculum-level skill emphasis (skillWeights)
4. **Student preferences** - Individual learning style preferences (studentSkillPrefs)
5. **Learning progression** - Stage-based exercise unlocking (stageWeight)

## Quick Start

```javascript
import { getBestExerciseForItem } from './utils/exerciseScoring.js';

// Define student's current proficiency (0 = beginner, 1 = mastered)
const proficiency = {
  meaning: 0.3,  // Understanding meaning
  recall: 0.2,   // Memory recall
  listen: 0.4,   // Listening comprehension
  read: 0.5,     // Reading comprehension
  speak: 0.1,    // Speaking production
  write: 0.1     // Writing production
};

// Get the best exercise for this vocabulary item
const result = getBestExerciseForItem({
  proficiency,
  currentStage: 1  // Student is at beginner stage
});

console.log(`Recommended exercise: ${result.bestExercise}`);
console.log(`Score: ${result.bestScore}`);
console.log('All scores:', result.allScores);
```

## Core Concepts

### Skills

The system tracks 6 fundamental language skills:

- **meaning** - Understanding the word/phrase meaning
- **recall** - Remembering the word/phrase from memory
- **listen** - Listening comprehension
- **read** - Reading comprehension
- **speak** - Speaking production
- **write** - Writing production

### Exercise Types

7 exercise types are available, each targeting different skill combinations:

| Exercise | Skills Trained | Stage |
|----------|---------------|-------|
| `read_translate` | meaning (0.4), listen (0.2), read (0.4) | 1 |
| `listen_translate` | meaning (0.5), listen (0.5) | 1 |
| `repeat_after_me` | listen (0.3), speak (0.7) | 1 |
| `read_out_loud` | read (0.5), speak (0.5) | 2 |
| `translate_speak` | recall (0.5), speak (0.5) | 2 |
| `translate_write` | recall (0.5), write (0.5) | 3 |
| `transcribe` | listen (0.5), write (0.5) | 3 |

### Learning Stages

Exercises are organized into 3 stages representing learning progression:

- **Stage 1** (Beginner): Recognition and comprehension exercises
- **Stage 2** (Intermediate): Active recall and production
- **Stage 3** (Advanced): Complex production and transcription

## Scoring Formula

For each exercise, the score is calculated as:

```
finalScore = baseScore × stageWeight

where:

baseScore = Σ (need[skill] × gain[skill] × skillWeight[skill] × studentPref[skill])
          for all skills

need[skill] = 1 - proficiency[skill]
stageWeight = penalty if exercise stage > current stage
```

### Stage Weight

- **Same or earlier stage**: weight = 1.0 (no penalty)
- **One stage ahead**: weight = 0.8 (moderate penalty)
- **Two+ stages ahead**: weight = 0.5 (strong penalty)

## Usage Examples

### Example 1: Basic Usage

```javascript
import { getBestExerciseForItem } from './utils/exerciseScoring.js';

// Beginner student weak in all areas
const proficiency = {
  meaning: 0.2,
  recall: 0.1,
  listen: 0.3,
  read: 0.2,
  speak: 0.1,
  write: 0.1
};

const result = getBestExerciseForItem({
  proficiency,
  currentStage: 1
});

// Likely recommends: 'listen_translate' or 'read_translate'
console.log(result.bestExercise);
```

### Example 2: With Skill Weights (Curriculum Emphasis)

```javascript
import { 
  getBestExerciseForItem,
  createDefaultSkillWeights 
} from './utils/exerciseScoring.js';

// Proficiency data
const proficiency = {
  meaning: 0.6,
  recall: 0.5,
  listen: 0.4,
  read: 0.7,
  speak: 0.3,
  write: 0.2
};

// Curriculum emphasizes speaking (e.g., conversation course)
const skillWeights = createDefaultSkillWeights();
skillWeights.speak = 2.0;  // Double emphasis on speaking
skillWeights.write = 0.5;  // De-emphasize writing

const result = getBestExerciseForItem({
  proficiency,
  currentStage: 2,
  skillWeights
});

// Will favor speaking exercises like 'translate_speak' or 'read_out_loud'
console.log(result.bestExercise);
```

### Example 3: With Student Preferences

```javascript
import { 
  getBestExerciseForItem,
  createDefaultStudentPrefs 
} from './utils/exerciseScoring.js';

const proficiency = {
  meaning: 0.5,
  recall: 0.4,
  listen: 0.5,
  read: 0.6,
  speak: 0.3,
  write: 0.3
};

// Student prefers audio-based learning
const studentPrefs = createDefaultStudentPrefs();
studentPrefs.listen = 1.5;  // Likes listening exercises
studentPrefs.speak = 1.3;   // Likes speaking exercises
studentPrefs.write = 0.4;   // Dislikes writing exercises

const result = getBestExerciseForItem({
  proficiency,
  currentStage: 2,
  studentSkillPrefs: studentPrefs
});

// Will favor listening/speaking exercises, avoid writing
console.log(result.bestExercise);
```

### Example 4: Advanced Student

```javascript
const proficiency = {
  meaning: 0.9,
  recall: 0.9,
  listen: 0.8,
  read: 0.9,
  speak: 0.7,
  write: 0.6  // Weakest skill
};

const result = getBestExerciseForItem({
  proficiency,
  currentStage: 3  // Advanced stage
});

// Will likely recommend 'translate_write' or 'transcribe' 
// to target the weakest skill at appropriate difficulty
console.log(result.bestExercise);
```

### Example 5: Filtering Available Exercises

```javascript
// Only allow specific exercises (e.g., based on lesson plan)
const result = getBestExerciseForItem({
  proficiency: { 
    meaning: 0.4, 
    recall: 0.3, 
    listen: 0.5,
    read: 0.4,
    speak: 0.2,
    write: 0.2
  },
  currentStage: 1,
  availableExercises: ['read_translate', 'listen_translate', 'repeat_after_me']
});

// Will only choose from the 3 specified exercises
console.log(result.bestExercise);
```

### Example 6: Analyzing All Scores

```javascript
const result = getBestExerciseForItem({
  proficiency: {
    meaning: 0.5,
    recall: 0.4,
    listen: 0.6,
    read: 0.5,
    speak: 0.3,
    write: 0.3
  },
  currentStage: 2
});

// Examine all scores for analytics
console.log('Exercise Rankings:');
const sorted = Object.entries(result.allScores)
  .sort(([,a], [,b]) => b - a);

sorted.forEach(([exercise, score]) => {
  console.log(`  ${exercise}: ${score.toFixed(3)}`);
});
```

## Advanced Usage

### Custom Gain Matrix

You can provide a custom gain matrix if you want to adjust how exercises train skills:

```javascript
import { GAIN_MATRIX, getBestExerciseForItem } from './utils/exerciseScoring.js';

// Clone the default matrix
const customGainMatrix = JSON.parse(JSON.stringify(GAIN_MATRIX));

// Adjust an exercise to train skills differently
customGainMatrix.read_translate.meaning = 0.5;  // More meaning practice
customGainMatrix.read_translate.read = 0.3;     // Less reading practice

const result = getBestExerciseForItem({
  proficiency: { /* ... */ },
  currentStage: 1,
  gainMatrix: customGainMatrix
});
```

### Custom Stage Mapping

```javascript
import { EXERCISE_STAGE, getBestExerciseForItem } from './utils/exerciseScoring.js';

// Clone default stage mapping
const customStages = { ...EXERCISE_STAGE };

// Make 'transcribe' available earlier
customStages.transcribe = 2;  // Was 3, now available at stage 2

const result = getBestExerciseForItem({
  proficiency: { /* ... */ },
  currentStage: 2,
  exerciseStage: customStages
});
```

## API Reference

### `getBestExerciseForItem(options)`

Returns the best exercise for a vocabulary item.

**Parameters:**
- `options.proficiency` (Object, required): Skill proficiency levels (0-1)
- `options.currentStage` (number, required): Current session stage (1-3)
- `options.gainMatrix` (Object, optional): Custom gain matrix
- `options.skillWeights` (Object, optional): Global skill weights (neutral = 1)
- `options.studentSkillPrefs` (Object, optional): Student preferences (neutral = 1)
- `options.exerciseStage` (Object, optional): Custom stage mapping
- `options.availableExercises` (Array, optional): Subset of exercises to consider

**Returns:**
```javascript
{
  bestExercise: "exercise_id",
  bestScore: 0.845,
  allScores: {
    read_translate: 0.623,
    listen_translate: 0.845,
    // ... scores for all exercises
  }
}
```

### `scoreExerciseForItem(options)`

Scores a single exercise for a vocabulary item.

**Parameters:**
- Same as `getBestExerciseForItem` plus:
- `options.exerciseId` (string, required): The exercise to score

**Returns:** number (the computed score)

### `computeNeed(proficiency)`

Computes learning need per skill (1 - proficiency).

**Parameters:**
- `proficiency` (Object): Skill proficiency levels

**Returns:** Object with need values per skill

### `computeStageWeight(exerciseStage, currentStage)`

Computes stage weight penalty.

**Parameters:**
- `exerciseStage` (number): Stage of the exercise
- `currentStage` (number): Current session stage

**Returns:** number (weight multiplier, neutral = 1.0)

## Integration Examples

### Integration with Assignment System

```javascript
import { getBestExerciseForItem } from './utils/exerciseScoring.js';
import StudentAssignmentProgress from '../models/assignments/StudentAssignmentProgress.js';

async function getNextExerciseForStudent(studentId, assignmentId, vocabularyItemId) {
  // Fetch student's progress
  const progress = await StudentAssignmentProgress.findOne({
    studentId,
    assignmentId
  });
  
  // Find vocabulary item progress
  const vocabProgress = progress.vocabularyProgress.find(
    vp => vp.vocabularyItemId.toString() === vocabularyItemId.toString()
  );
  
  // Build proficiency object from performance data
  const proficiency = {
    meaning: calculateMeaningProficiency(vocabProgress),
    recall: calculateRecallProficiency(vocabProgress),
    listen: calculateListenProficiency(vocabProgress),
    read: calculateReadProficiency(vocabProgress),
    speak: calculateSpeakProficiency(vocabProgress),
    write: calculateWriteProficiency(vocabProgress)
  };
  
  // Get student preferences (could be stored in user profile)
  const student = await User.findById(studentId);
  const studentPrefs = student.learningPreferences || {};
  
  // Determine current stage based on overall progress
  const currentStage = determineStudentStage(progress);
  
  // Get best exercise
  const result = getBestExerciseForItem({
    proficiency,
    currentStage,
    studentSkillPrefs: studentPrefs
  });
  
  return result.bestExercise;
}
```

### Integration with Exercise Session

```javascript
import { getBestExerciseForItem } from './utils/exerciseScoring.js';

class ExerciseSession {
  constructor(studentId, assignmentId) {
    this.studentId = studentId;
    this.assignmentId = assignmentId;
    this.currentStage = 1;
    this.exercisesCompleted = 0;
  }
  
  async getNextExercise(vocabularyItems) {
    // Select vocabulary item (e.g., least practiced)
    const targetItem = this.selectTargetVocabulary(vocabularyItems);
    
    // Get proficiency for this item
    const proficiency = await this.getProficiencyForItem(targetItem._id);
    
    // Get best exercise type
    const result = getBestExerciseForItem({
      proficiency,
      currentStage: this.currentStage
    });
    
    return {
      vocabularyItem: targetItem,
      exerciseType: result.bestExercise,
      score: result.bestScore
    };
  }
  
  // Progress stage after certain milestones
  checkStageProgression() {
    if (this.exercisesCompleted >= 10 && this.currentStage === 1) {
      this.currentStage = 2;
    } else if (this.exercisesCompleted >= 25 && this.currentStage === 2) {
      this.currentStage = 3;
    }
  }
}
```

## Testing

Run the test suite:

```bash
npm test -- exerciseScoring.test.js
```

The test suite includes:
- Unit tests for each core function
- Integration tests with realistic scenarios
- Edge case handling
- Validation tests

## Best Practices

1. **Always validate proficiency data** before passing to the scoring system
2. **Cache skill weights and preferences** at the session level to avoid repeated lookups
3. **Log all scores** (not just the best) for analytics and debugging
4. **Update proficiency regularly** based on exercise performance
5. **Start students at stage 1** and progress gradually
6. **Use neutral weights (1.0) as defaults** and only adjust when needed
7. **Monitor score distributions** to ensure exercises are being selected appropriately

## Performance Considerations

- All scoring operations are synchronous and fast (O(n) where n = number of exercises)
- No database queries - purely computational
- Can be called frequently without performance concerns
- Consider caching results if proficiency doesn't change between calls

## Future Enhancements

Possible extensions to the system:

1. **Adaptive stage progression** - Automatically advance stages based on performance
2. **Temporal spacing** - Factor in time since last practice of each skill
3. **Exercise variety bonus** - Slightly boost exercises not used recently
4. **Difficulty adjustment** - Factor in item difficulty beyond proficiency
5. **Multi-item optimization** - Select best sequence of exercises across multiple items

## Troubleshooting

### All scores are very low

- Check that proficiency values are in [0, 1] range
- Verify skillWeights and studentPrefs don't have very small values
- Ensure currentStage isn't too high for available exercises

### Same exercise always recommended

- Increase exercise variety by adjusting gain matrix
- Check if proficiency is stale (not updating after exercises)
- Consider adding variety bonus to recently-used exercises

### Stage 3 exercises never selected

- Student may not have reached stage 3 yet
- Check if stage penalties are too harsh for your use case
- Consider more gradual stage progression

## License

Internal use only - LingoLabs Mobile App

## Support

For questions or issues, contact the development team or refer to the test suite for usage examples.
