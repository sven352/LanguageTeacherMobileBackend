# Status and Levels Guide

This document clarifies the different status and level systems used throughout the application.

## Overview

There are **TWO SEPARATE** concepts:

1. **Vocabulary Item Status** - Overall progress state of a vocabulary item
2. **Skill Proficiency Level** - Mastery level for individual skills (meaning, recall, listen, read, speak, write)

---

## 1. Vocabulary Item Status

**Purpose**: Track the overall completion state of a vocabulary item in an assignment.

**Location**: `StudentAssignmentProgress.vocabularyProgress[].status`

**Values**:
- `not_started` - Student hasn't practiced this item yet
- `in_progress` - Student has practiced but hasn't mastered it
- `mastered` - Student has achieved mastery (75%+ accuracy with 3+ correct answers)

**Usage**:
```javascript
{
  vocabularyItemId: "...",
  status: "in_progress",  // ← Vocabulary item status
  attemptsCount: 5,
  correctCount: 3,
  incorrectCount: 2
}
```

**Progression Rules**:
- Starts as `not_started`
- Becomes `in_progress` after first attempt
- Becomes `mastered` when: `correctCount >= 3 AND accuracy >= 75%`

---

## 2. Skill Proficiency Level

**Purpose**: Indicate how well the student has mastered each of the 6 individual skills.

**Location**: Calculated dynamically in `assignmentStats.js` based on exercise performance

**Values**:
- `not_started` (0%) - No data or 0% proficiency
- `beginner` (1-19%) - Very early learning
- `developing` (20-39%) - Making progress
- `proficient` (40-79%) - Good command
- `mastered` (80-100%) - Full mastery

**Usage**:
```javascript
{
  meaning: { proficiency: 0.65, percentage: 65, level: "proficient" },
  recall: { proficiency: 0.32, percentage: 32, level: "developing" },
  listen: { proficiency: 0.85, percentage: 85, level: "mastered" },
  read: { proficiency: 0.45, percentage: 45, level: "proficient" },
  speak: { proficiency: 0.18, percentage: 18, level: "beginner" },
  write: { proficiency: 0.05, percentage: 5, level: "not_started" }
}
```

**Calculation**:
```javascript
proficiency = accuracy × confidenceFactor

where:
- accuracy = correct attempts / total attempts (for exercises training that skill)
- confidenceFactor = min(totalAttempts / 10, 1)
  - 1 attempt → 0.1 confidence
  - 5 attempts → 0.5 confidence
  - 10+ attempts → 1.0 confidence

level = getProficiencyLevel(proficiency)
  - proficiency >= 0.8 → "mastered"
  - proficiency >= 0.4 → "proficient"
  - proficiency >= 0.2 → "developing"
  - proficiency >= 0.01 → "beginner"
  - proficiency == 0 → "not_started"
```

---

## 3. Learning Stage (Session Level)

**Purpose**: Determine which exercise types are appropriate for the student's overall progress.

**Location**: Calculated in `exerciseScoringIntegration.js`

**Values**:
- `Stage 1` (Beginner) - < 30% of items mastered
- `Stage 2` (Intermediate) - 30-60% of items mastered
- `Stage 3` (Advanced) - > 60% of items mastered

**Usage**:
```javascript
const stage = determineStudentStage(studentProgress);
// stage = 1, 2, or 3

// Affects exercise selection via stageWeight penalty
if (exerciseStage > studentStage) {
  stageWeight = 0.5; // 50% penalty for advanced exercises
} else {
  stageWeight = 1.0; // No penalty
}
```

---

## Complete Example

### Database State
```javascript
StudentAssignmentProgress {
  vocabularyProgress: [
    {
      vocabularyItemId: "vocab123",
      status: "in_progress",              // ← Vocabulary Status
      attemptsCount: 8,
      correctCount: 7,
      incorrectCount: 1,
      exerciseTypePerformance: {
        "read_translate": {
          attempts: 5,
          correct: 5
        },
        "repeat_after_me": {
          attempts: 3,
          correct: 2
        }
      }
    }
  ],
  overallProgress: {
    totalItems: 10,
    masteredItems: 2,              // ← Used for Stage calculation
    inProgressItems: 6,
    notStartedItems: 2
  }
}
```

### Calculated Stats
```javascript
{
  // Vocabulary item status (from DB)
  status: "in_progress",
  
  // Skill proficiency levels (calculated)
  skills: {
    meaning: { 
      proficiency: 0.50,           // 5 correct / 5 attempts × 0.5 confidence
      percentage: 50, 
      level: "proficient"          // ← Skill Level
    },
    listen: { 
      proficiency: 0.40,           // (5+2) correct / (5+3) attempts × 0.8 confidence
      percentage: 40, 
      level: "proficient" 
    },
    speak: { 
      proficiency: 0.20,           // 2 correct / 3 attempts × 0.3 confidence
      percentage: 20, 
      level: "developing" 
    },
    read: { 
      proficiency: 0.50, 
      percentage: 50, 
      level: "proficient" 
    },
    recall: { 
      proficiency: 0, 
      percentage: 0, 
      level: "not_started" 
    },
    write: { 
      proficiency: 0, 
      percentage: 0, 
      level: "not_started" 
    }
  },
  
  // Learning stage (from overall progress)
  stage: 1                         // ← Session Stage (20% mastered < 30%)
}
```

### UI Display

**Assignment Detail Page:**
```
Vocabulary Item: "bonjour"
Status: In Progress ✓              ← Vocabulary Status

Your Skills:
  Meaning:  ████████░░ 50% (Proficient)    ← Skill Level
  Listen:   ████████░░ 40% (Proficient)
  Speak:    ████░░░░░░ 20% (Developing)
  Read:     ████████░░ 50% (Proficient)
  Recall:   ░░░░░░░░░░ 0% (Not Started)
  Write:    ░░░░░░░░░░ 0% (Not Started)
```

---

## Why Skills Show Different Levels

**Q: Why do I only see 3 skills with progress?**

**A:** Because only certain exercise types train certain skills. From the GAIN_MATRIX:

- `read_translate` trains: **meaning, read, listen**
- `listen_translate` trains: **meaning, listen**
- `repeat_after_me` trains: **listen, speak**
- `translate_speak` trains: **recall, speak**
- `read_out_loud` trains: **read, speak**
- `translate_write` trains: **recall, write**
- `transcribe` trains: **listen, write**

If you've only done `read_translate` exercises, you'll only see progress in:
- ✅ meaning
- ✅ read
- ✅ listen
- ❌ recall (not trained)
- ❌ speak (not trained)
- ❌ write (not trained)

---

## Why Skills Show 10% (or Low Percentages)

**Q: Why are all my skills at 10% even though I got 100% correct?**

**A:** The **confidence factor** prevents early luck from showing as mastery:

```
proficiency = accuracy × confidenceFactor
confidenceFactor = min(attempts / 10, 1)
```

**Examples:**
- 1 attempt, 100% correct: `1.0 × 0.1 = 0.1` → **10%** (beginner)
- 5 attempts, 100% correct: `1.0 × 0.5 = 0.5` → **50%** (proficient)
- 10 attempts, 100% correct: `1.0 × 1.0 = 1.0` → **100%** (mastered)
- 10 attempts, 70% correct: `0.7 × 1.0 = 0.7` → **70%** (proficient)

This is **by design** - it requires consistent performance over multiple attempts to show high proficiency.

---

## Summary Table

| Concept | Purpose | Values | Where Used |
|---------|---------|--------|------------|
| **Vocabulary Status** | Item completion state | `not_started`, `in_progress`, `mastered` | DB: StudentAssignmentProgress |
| **Skill Level** | Individual skill mastery | `not_started`, `beginner`, `developing`, `proficient`, `mastered` | Calculated: assignmentStats.js |
| **Learning Stage** | Session difficulty tier | `1` (beginner), `2` (intermediate), `3` (advanced) | Calculated: exerciseScoringIntegration.js |

---

## Troubleshooting

### Issue: Some skills never show progress

**Cause:** Those skills aren't being trained by the exercise types you're doing.

**Solution:** The scoring system will automatically select different exercise types as you progress. Or ensure your practice sessions include varied exercise types.

### Issue: Skills stuck at low percentages

**Cause:** Not enough attempts yet. Need 10+ attempts for full confidence.

**Solution:** Keep practicing! The system requires consistent performance.

### Issue: Vocabulary status stuck at "in_progress"

**Cause:** Hasn't reached mastery threshold (75% accuracy with 3+ correct).

**Solution:** Continue practicing until you achieve 3+ correct answers with good accuracy.

---

## Color Coding in UI

**Skill Proficiency Colors:**
- 🟢 Green (`mastered`) - 80-100%
- 🔵 Blue (`proficient`) - 40-79%
- 🟣 Purple (`developing`) - 20-39%
- 🟡 Yellow (`beginner`) - 1-19%
- ⚪ Gray (`not_started`) - 0%

**Vocabulary Status Colors:**
- 🟢 Green - `mastered`
- 🟡 Yellow - `in_progress`
- ⚪ Gray - `not_started`
