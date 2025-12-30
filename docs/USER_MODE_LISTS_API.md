# User Mode Lists API Reference

## Overview
Backend API endpoints for loading and managing lists in user mode. Lists are analogous to lessons (for creation) and assignments (for practice) but simplified for individual users.

## Database Service Functions

### `loadListsList(userId)`
Loads a lightweight list of all lists for a user.

**Parameters:**
- `userId` - The ID of the user

**Returns:**
```javascript
[
  {
    _id: ObjectId,
    title: String,
    description: String,
    status: 'active' | 'archived',
    studyLanguage: String,
    knownLanguage: String,
    lastPracticedAt: Date,
    totalPracticeSessions: Number,
    completionPercentage: Number,
    vocabularyCount: Number  // Added without loading full vocabulary
  }
]
```

**Usage:**
```javascript
const lists = await databaseService.loadListsList(userId);
```

### `loadList(listId)`
Loads full details for a specific list including vocabulary.

**Parameters:**
- `listId` - The ID of the list to load

**Returns:**
```javascript
{
  _id: ObjectId,
  title: String,
  description: String,
  studyLanguage: String,
  knownLanguage: String,
  ownerId: ObjectId,
  prompt: String,
  uploads: Array,
  vocabulary: [vocabularyItems],
  status: 'active' | 'archived',
  lastPracticedAt: Date,
  totalPracticeSessions: Number,
  completionPercentage: Number,
  createdAt: Date,
  updatedAt: Date
}
```

**Usage:**
```javascript
const list = await databaseService.loadList(listId);
```

## Socket Events

### `loadListsList`
Loads all lists for the current user with progress stats.

**Request:**
```javascript
socket.emit("loadListsList", {
  appMode: 'user'
});
```

**Response:**
```javascript
socket.on("listsListLoaded", (data) => {
  // data.lists contains array of lists with stats
  const { lists } = data;
});
```

**Error Response:**
```javascript
socket.on("loadListsListError", (error) => {
  console.error(error.message);
});
```

**List Object with Stats:**
```javascript
{
  _id: String,
  title: String,
  description: String,
  status: String,
  studyLanguage: String,
  knownLanguage: String,
  lastPracticedAt: Date,
  totalPracticeSessions: Number,
  completionPercentage: Number,
  vocabularyCount: Number,
  stats: {
    totalItems: Number,
    masteredItems: Number,
    inProgressItems: Number,
    notStartedItems: Number,
    totalExercisesCompleted: Number,
    lastPracticeAt: Date
  } | null  // null if no practice yet
}
```

### `loadList`
Loads a specific list with full details and vocabulary items with individual stats.

**Request:**
```javascript
socket.emit("loadList", {
  listId: '507f1f77bcf86cd799439011',
  appMode: 'user'
});
```

**Response:**
```javascript
socket.on("listLoaded", (data) => {
  const { list } = data;
  // list contains full details including vocabulary with stats
});
```

**Error Response:**
```javascript
socket.on("loadListError", (error) => {
  console.error(error.message);
});
```

**List Object Structure:**
```javascript
{
  _id: String,
  title: String,
  description: String,
  studyLanguage: String,
  knownLanguage: String,
  ownerId: String,
  prompt: String,
  uploads: Array,
  status: String,
  vocabulary: [
    {
      _id: String,
      studyLanguageText: String,
      studyLanguageAudio: String,
      translationText: String,
      translationAudio: String,
      category: 'mandatory' | 'optional' | 'supplementary',
      itemType: 'word' | 'sentence',
      notes: String,
      stats: {
        status: 'not_started' | 'in_progress' | 'mastered',
        attemptsCount: Number,
        correctCount: Number,
        incorrectCount: Number,
        lastAttemptAt: Date,
        masteredAt: Date,
        nextReviewAt: Date,  // SRS
        exerciseTypePerformance: Map
      } | null  // null if no practice yet
    }
  ],
  stats: {
    totalItems: Number,
    masteredItems: Number,
    inProgressItems: Number,
    notStartedItems: Number,
    totalExercisesCompleted: Number,
    lastPracticeAt: Date,
    startedAt: Date,
    completedAt: Date
  } | null,
  lastPracticedAt: Date,
  totalPracticeSessions: Number,
  completionPercentage: Number
}
```

## Security

### Authorization
- Lists can only be accessed by their owner (userId === ownerId)
- Only available in 'user' app mode
- Socket handlers verify ownership before returning data

### Validation
- `appMode` must be 'user'
- User must be authenticated (via socket.decoded._id)
- List must exist and belong to the requesting user

## Features

### Progress Tracking
Lists automatically track:
- Individual vocabulary item progress (via UserListProgress)
- Overall progress statistics
- Spaced Repetition System (SRS) for optimal review timing
- Exercise-type specific performance

### Reading Exercise Pre-generation
When loading a list, the system automatically pre-generates reading exercises in the background for better user experience.

## Comparison with Assignments

| Feature | Assignments | Lists |
|---------|-------------|-------|
| Ownership | Teacher creates, students practice | User creates and practices |
| Class Association | Linked to a class | No class, individual user only |
| Access Control | Class-based | Owner-based |
| Progress Model | StudentAssignmentProgress | UserListProgress |
| Stats View | Teacher view + Student view | User view only |
| List Endpoint | loadAssignmentsList(classId) | loadListsList(userId) |
| Detail Endpoint | loadAssignment(assignmentId) | loadList(listId) |

## Usage Example

```javascript
// Frontend code example
import { socket } from './socketConnection';

// Load all lists for current user
socket.emit('loadListsList', { appMode: 'user' });

socket.on('listsListLoaded', ({ lists }) => {
  console.log('User has', lists.length, 'lists');
  lists.forEach(list => {
    console.log(`${list.title}: ${list.stats?.masteredItems || 0}/${list.vocabularyCount} mastered`);
  });
});

// Load specific list
socket.emit('loadList', { 
  listId: 'abc123',
  appMode: 'user' 
});

socket.on('listLoaded', ({ list }) => {
  console.log('List loaded:', list.title);
  console.log('Vocabulary items:', list.vocabulary.length);
  console.log('Progress:', list.stats);
});
```

## Next Steps

To complete the user mode implementation:
1. Create endpoints for creating/updating/deleting lists
2. Implement list practice sessions (analogous to assignment practice)
3. Update frontend ListOfLists component to use these endpoints
4. Add list detail view component
5. Implement list creation/editing UI
