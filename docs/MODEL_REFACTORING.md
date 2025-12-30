# Model Refactoring Summary

## Overview
Refactored the List, Lesson, Assignment, and Progress tracking models to use shared schemas, eliminating code duplication and making the codebase more maintainable.

## Changes Made

### 1. Created Shared Schemas ([backend/app/models/shared/commonSchemas.js](backend/app/models/shared/commonSchemas.js))

Extracted common schemas and methods into a centralized file:

- **vocabularyItemSchema** - Used by Lessons, Assignments, and Lists
- **uploadSchema** - For file attachments (images/documents)
- **spacedRepetitionSchema** - SM-2 algorithm state for spaced repetition
- **vocabularyProgressSchema** - Tracks progress for individual vocabulary items
- **progressTrackingMethods** - Shared methods for progress tracking:
  - `updateVocabularyProgress()` - Updates item progress after practice
  - `updateOverallProgress()` - Recalculates aggregate statistics
  - `getDueForReview()` - Gets items due for SRS review
  - `updateSRS()` - Updates spaced repetition state (SM-2 algorithm)

### 2. Refactored Models to Use Shared Schemas

#### Updated Files:
- [backend/app/models/lists/List.js](backend/app/models/lists/List.js)
- [backend/app/models/lists/UserListProgress.js](backend/app/models/lists/UserListProgress.js)
- [backend/app/models/lessons/Lessons.js](backend/app/models/lessons/Lessons.js)
- [backend/app/models/assignments/assignments.js](backend/app/models/assignments/assignments.js)
- [backend/app/models/assignments/StudentAssignmentProgress.js](backend/app/models/assignments/StudentAssignmentProgress.js)

#### Benefits:
1. **DRY Principle** - No code duplication across models
2. **Single Source of Truth** - Schema changes only need to be made in one place
3. **Consistency** - All models use identical structures for common fields
4. **Easier Maintenance** - Bug fixes and improvements apply to all models automatically
5. **Type Safety** - Shared schemas ensure consistent field types across models

### 3. Architecture

```
backend/app/models/
├── shared/
│   └── commonSchemas.js         # Shared schemas and methods
├── lists/
│   ├── List.js                  # Uses vocabularyItemSchema, uploadSchema
│   ├── UserListProgress.js      # Uses vocabularyProgressSchema, progressTrackingMethods
│   └── index.js
├── lessons/
│   └── Lessons.js               # Uses vocabularyItemSchema, uploadSchema
└── assignments/
    ├── assignments.js           # Uses vocabularyItemSchema, uploadSchema
    └── StudentAssignmentProgress.js  # Uses vocabularyProgressSchema
                                      # Has additional methods: updateSRSState, rank methods
```

### 4. Preserved Unique Functionality

**StudentAssignmentProgress** retains its unique methods:
- `updateSRSState()` - Uses external SRS utilities
- `incrementVocabGames()` - Rank system tracking
- `addReadingWords()` - Reading metrics
- `addSpeakingWords()` - Speaking metrics
- `getRankInfo()` - Rank calculation

**UserListProgress** uses the shared methods directly via mixin:
```javascript
Object.assign(userListProgressSchema.methods, progressTrackingMethods);
```

## Testing Recommendations

After this refactoring, test the following:
1. Create a new List and verify vocabulary items are stored correctly
2. Practice a List and verify progress tracking works
3. Create a new Lesson and verify it still works as before
4. Practice an Assignment and verify student progress tracking works
5. Verify SRS (spaced repetition) still functions correctly
6. Check that rank metrics are still tracked properly for students

## Future Improvements

Consider consolidating the different progress models:
- `StudentAssignmentProgress` (for students practicing assignments)
- `UserListProgress` (for users practicing lists)

These could potentially share even more code or be unified into a single polymorphic progress tracking model if the differences are minimal.
