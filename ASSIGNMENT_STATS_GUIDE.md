# Assignment Statistics Feature Guide

## Overview

This feature adds comprehensive statistics tracking for student assignments, displaying:
- Individual vocabulary item skill proficiencies (6 skills: meaning, recall, listen, read, speak, write)
- Per-item accuracy and attempt counts
- Aggregated assignment-level statistics
- Progress tracking and completion percentages

## Backend Implementation

### New File: `app/utils/assignmentStats.js`

#### Key Functions:

1. **`buildSkillStats(vocabProgress)`**
   - Calculates proficiency (0-1) for all 6 skills for a vocabulary item
   - Returns percentage (0-100) and level (not_started, beginner, developing, proficient, mastered)
   - Uses learning curve: requires ~10 attempts for full confidence

2. **`calculateAssignmentStats(progressDoc)`**
   - Aggregates statistics across all vocabulary items in an assignment
   - Returns:
     - Total/started/mastered item counts
     - Overall accuracy percentage
     - Average skills across all items
     - Skill distribution (how many items at each proficiency level)
     - Completion percentage

3. **`getVocabularyItemStats(vocabProgress)`**
   - Returns detailed stats for a single vocabulary item
   - Includes per-exercise-type performance breakdown

4. **`getVocabularyItemsWithStats(progressDoc, vocabularyItems)`**
   - Enriches vocabulary item objects with their statistics
   - Used when loading assignment details

### Socket Handler Updates: `app/sockets/chatSocketHandler.js`

#### Updated Events:

**`loadAssignments`**
- Now includes `stats` object for each assignment
- Stats are null if student hasn't started the assignment
- Shows aggregated data: accuracy, attempts, completion percentage

**`loadAssignment`**
- Returns assignment with enriched vocabulary items
- Each vocabulary item includes `stats` object with:
  - Individual skill proficiencies
  - Accuracy and attempt counts
  - Per-exercise-type performance

## Frontend Implementation

### Assignment Detail Page: `frontend/app/(app)/(student)/assignments/[id].tsx`

#### New Features:

1. **Progress Statistics Card**
   - Displays when student has attempted exercises (`stats.totalAttempts > 0`)
   - Shows:
     - Overall accuracy percentage
     - Total attempts
     - Completion percentage

2. **Average Skills Display**
   - Progress bars for each of 6 skills
   - Color-coded by proficiency level:
     - Mastered: green (primaryCorrect)
     - Proficient: blue (primary)
     - Developing: purple (primaryVariant)
     - Beginner: gray (textOnSurfaceInactive)
     - Not started: light gray (border)

3. **Per-Item Skill Stats**
   - Shown under each vocabulary item
   - Displays attempts and accuracy
   - Shows top 3 skills with percentages (mini chips)

#### New Helper Function:
```typescript
getSkillColor(level: string, colors: any)
```
Maps proficiency levels to theme colors.

### Assignment List: `frontend/components/classManagement/ListOfAssignements.tsx`

#### Enhanced Cards:

1. **Stats Grid**
   - Three-column display showing:
     - Accuracy percentage
     - Completion percentage  
     - Total attempts
   - Only visible when student has started assignment

2. **Progress Bar**
   - Visual representation of completion
   - Shows "X / Y mastered" label
   - Color-coded with primaryCorrect color

## Data Flow

```
Student attempts exercise
    ↓
ExerciseResult saved with exerciseType
    ↓
StudentAssignmentProgress updated:
  - vocabularyProgress.exerciseTypePerformance Map
  - Per-item correctCount, incorrectCount, attemptsCount
    ↓
Frontend requests assignment data
    ↓
Backend calculates stats from exerciseTypePerformance
    ↓
Frontend displays:
  - Skill proficiencies per item
  - Aggregated assignment statistics
  - Progress bars and visualizations
```

## Skill Calculation Logic

### Exercise Type → Skills Mapping
```javascript
const exerciseToSkillsMap = {
  read_translate: ['meaning', 'read', 'listen'],
  listen_translate: ['meaning', 'listen'],
  repeat_after_me: ['listen', 'speak'],
  translate_speak: ['recall', 'speak'],
  read_out_loud: ['read', 'speak'],
  translate_write: ['recall', 'write'],
  transcribe: ['listen', 'write']
};
```

### Proficiency Calculation
1. Aggregate correct/total attempts from all exercises that train the skill
2. Calculate accuracy: `correct / total`
3. Apply confidence factor: `min(totalAttempts / 10, 1)`
4. Final proficiency: `accuracy × confidenceFactor`

This means:
- Early successes don't immediately indicate mastery
- Need ~10 attempts to reach maximum confidence
- Multiple exercise types contribute to each skill

## Proficiency Levels

| Level | Proficiency Range | Description |
|-------|------------------|-------------|
| mastered | ≥ 0.8 | Student has demonstrated consistent mastery |
| proficient | 0.6 - 0.8 | Strong understanding with occasional errors |
| developing | 0.4 - 0.6 | Making progress, needs more practice |
| beginner | 0.2 - 0.4 | Early stages of learning |
| not_started | < 0.2 or 0 attempts | Little to no practice data |

## Testing

To verify the feature works:

1. **Start a practice session** with some vocabulary items
2. **Complete several exercises** for the same items
3. **Navigate back to assignment list** - cards should show stats
4. **Open assignment detail page** - should show:
   - Progress statistics card
   - Average skills with progress bars
   - Per-item stats under each vocabulary item

## Future Enhancements

Potential improvements:
1. **Skill history graphs** - track proficiency over time
2. **Recommended focus areas** - suggest which skills need work
3. **Class-wide analytics** - teacher view of student progress
4. **Skill badges/achievements** - gamification elements
5. **Export reports** - PDF/CSV of student statistics
6. **Time-based insights** - "practiced 3 times this week"

## API Reference

### Socket Events

#### Client → Server
```javascript
socket.emit("loadAssignments", { classId: "..." });
socket.emit("loadAssignment", { assignmentId: "..." });
```

#### Server → Client
```javascript
socket.on("assignmentsLoaded", (data) => {
  // data.assignments[i].stats = { accuracy, totalAttempts, completionPercentage, ... }
});

socket.on("assignmentLoaded", (data) => {
  // data.assignment.stats = { overall stats }
  // data.assignment.vocabulary[i].stats = { 
  //   skills: { meaning: {...}, recall: {...}, ... },
  //   accuracy, attemptsCount, ... 
  // }
});
```

## Integration with Exercise Scoring System

This statistics system complements the exercise scoring system:
- **Scoring system** uses stats to select optimal next exercise
- **Stats system** tracks performance to inform scoring
- Both use the same 6-skill model and exercise-to-skill mappings
- Form a closed loop: selection → attempt → stats → selection

Together they create an adaptive learning system that:
1. Selects exercises targeting weak skills
2. Tracks student performance across skills
3. Visualizes progress to student
4. Continuously optimizes exercise selection
