# SRS System Architecture Diagram

## Complete System Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│                         PRACTICE SESSION                             │
└─────────────────────────────────────────────────────────────────────┘
                                   │
                                   │ Student starts practice
                                   ▼
              ┌────────────────────────────────────┐
              │   startPracticeSession Socket      │
              │   - Load assignment                │
              │   - Load student progress          │
              └────────────────────────────────────┘
                                   │
                                   ▼
              ┌────────────────────────────────────┐
              │   SessionExerciseBuilder           │
              │   ┌──────────────────────────┐     │
              │   │ useSRS flag?             │     │
              │   └──────────────────────────┘     │
              │          │           │             │
              │          ▼           ▼             │
              │      [YES]        [NO]            │
              │          │           │             │
              │          │           └─────────┐   │
              │          ▼                     │   │
              │   selectSessionItems          │   │
              │   (SRS-based)                 │   │
              │          │                     │   │
              │          ▼                     ▼   │
              │   ┌──────────────────────────────┐ │
              │   │ All selected vocab items     │ │
              │   └──────────────────────────────┘ │
              └────────────────────────────────────┘
                                   │
                    ┌──────────────┴──────────────┐
                    │  For Each Vocabulary Item    │
                    └──────────────┬──────────────┘
                                   │
                                   ▼
              ┌────────────────────────────────────┐
              │  Exercise Selection                │
              │  ┌──────────────────────────┐      │
              │  │ 1. Stage Gating          │      │
              │  │    → Get allowed types   │      │
              │  └──────────────────────────┘      │
              │  ┌──────────────────────────┐      │
              │  │ 2. Base Scoring          │      │
              │  │    → Score each type     │      │
              │  └──────────────────────────┘      │
              │  ┌──────────────────────────┐      │
              │  │ 3. Variety Penalty       │      │
              │  │    → Penalize recent     │      │
              │  └──────────────────────────┘      │
              │  ┌──────────────────────────┐      │
              │  │ 4. Softmax Sampling      │      │
              │  │    → Pick exercise       │      │
              │  └──────────────────────────┘      │
              └────────────────────────────────────┘
                                   │
                                   ▼
              ┌────────────────────────────────────┐
              │  Build Exercise                    │
              │  - Generate question               │
              │  - Fetch audio if needed           │
              │  - Set modalities                  │
              └────────────────────────────────────┘
                                   │
                                   ▼
                       [ Session exercises ] ──────► Frontend
                                   │
                                   │ Student practices
                                   ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      EXERCISE EVALUATION                             │
└─────────────────────────────────────────────────────────────────────┘
                                   │
                                   ▼
              ┌────────────────────────────────────┐
              │  evaluateAssignmentAnswer Socket   │
              │  - Determine correctness           │
              │  - Collect timing data             │
              └────────────────────────────────────┘
                                   │
                    ┌──────────────┴──────────────┐
                    │                             │
                    ▼                             ▼
    ┌────────────────────────┐     ┌────────────────────────┐
    │ Update Vocab Progress  │     │  Update SRS State      │
    │ - Attempts count       │     │  - Derive quality (q)  │
    │ - Correct/incorrect    │     │  - Apply SM-2          │
    │ - Exercise type perf   │     │  - Calculate next date │
    │ - Status (mastered?)   │     │  - Update ease factor  │
    └────────────────────────┘     └────────────────────────┘
                    │                             │
                    └──────────────┬──────────────┘
                                   ▼
                    ┌───────────────────────────┐
                    │  Save StudentProgress     │
                    │  (includes both updates)  │
                    └───────────────────────────┘
                                   │
                                   ▼
                           [ Feedback ] ──────► Frontend
```

## SRS State Lifecycle

```
┌─────────────────────────────────────────────────────────────────────┐
│                     VOCABULARY ITEM LIFECYCLE                        │
└─────────────────────────────────────────────────────────────────────┘

     ┌────────────────┐
     │   NOT STARTED  │  repetitions = 0
     │   (NEW ITEM)   │  lastReviewAt = null
     └────────────────┘
            │
            │ First practice
            ▼
     ┌────────────────┐
     │   LEARNING     │  repetitions < 2
     │   (STAGE 1)    │  interval: 1 day
     └────────────────┘
            │
            │ q >= 3 (correct)
            ▼
     ┌────────────────┐
     │   LEARNING     │  repetitions = 1
     │   (STAGE 1-2)  │  interval: 6 days
     └────────────────┘
            │
            │ q >= 3 (correct)
            ▼
     ┌────────────────┐
     │  PROGRESSING   │  repetitions = 2+
     │  (STAGE 2-3)   │  interval: 6 × easeFactor
     └────────────────┘
            │
            │ Multiple q >= 3
            ▼
     ┌────────────────┐
     │    MASTERED    │  repetitions = 8+
     │   (STAGE 3)    │  interval: 30+ days
     └────────────────┘
            │
            │ Occasional review
            ▼
     ┌────────────────┐
     │  LONG-TERM     │  interval: 60+ days
     │   RETENTION    │  easeFactor: 2.8+
     └────────────────┘

     ┌────────────────┐
     │  UNSTABLE      │  q < 3 (incorrect)
     │  ← Any stage   │  → Reset to 1 day
     └────────────────┘
            │
            │ Practice again
            └──────────► Back to LEARNING
```

## Quality Score Derivation

```
┌─────────────────────────────────────────────────────────────────────┐
│                    QUALITY SCORE CALCULATION                         │
└─────────────────────────────────────────────────────────────────────┘

Exercise Result:
  ┌─────────────┐
  │ isCorrect?  │
  └─────────────┘
         │
    ┌────┴────┐
    │         │
   NO        YES
    │         │
    ▼         ▼
┌────────┐ ┌──────────┐
│usedHint│ │confidence│
└────────┘ └──────────┘
    │         │
 ┌──┴──┐   ┌─┴─┬─┬─┐
 │     │   │   │ │ │
YES   NO   LOW MED HIGH
 │     │   │   │ │ │
 ▼     ▼   ▼   ▼ ▼ ▼
q=1   q=0  q=3 q=4 q=5
           │   │ │
           │   │ └──► Production exercises only
           │   └────► Comprehension capped at 4
           └────────► All exercises

Quality Score → SM-2 Algorithm:

q < 3  → Fail → Reset interval to 1 day
q = 3  → OK   → Maintain/increase slightly
q = 4  → Good → Increase ease factor
q = 5  → Great→ Increase ease factor more
```

## Exercise Selection Decision Tree

```
┌─────────────────────────────────────────────────────────────────────┐
│                   EXERCISE SELECTION PROCESS                         │
└─────────────────────────────────────────────────────────────────────┘

Student Stage?
     │
     ├─── Stage 1 ──► Allowed: [read_translate, listen_translate, repeat_after_me]
     │
     ├─── Stage 2 ──► Allowed: [+ translate_speak, read_out_loud]
     │
     └─── Stage 3 ──► Allowed: [+ translate_write, transcribe]
            │
            ▼
     Proficiency Profile
            │
     ┌──────┴──────┐
     │             │
  Need = 1-Prof    Gain Matrix
     │             │
     └──────┬──────┘
            │
            ▼
     Base Score = Σ(need × gain × weights)
            │
            ▼
     Recent Exercise Count?
     ┌────┴────┐
  Count=0  Count>0
     │        │
     │        └──► Apply Penalty
     │                 │
     └─────────────────┘
            │
            ▼
     Adjusted Score = base / (1 + α × count)
            │
            ▼
     Softmax Probabilities
     prob_i = exp(score_i / T) / Σ exp(score_j / T)
            │
            ▼
     Sample from Distribution
            │
            ▼
     Selected Exercise Type!
```

## Session Composition (SRS Enabled)

```
┌─────────────────────────────────────────────────────────────────────┐
│                        SESSION BUILDING                              │
└─────────────────────────────────────────────────────────────────────┘

All Vocabulary Items
         │
         ▼
┌────────────────────┐
│ Categorize by SRS  │
└────────────────────┘
         │
    ┌────┴────┬─────────┐
    │         │         │
    ▼         ▼         ▼
┌────────┐ ┌──────────┐ ┌────────┐
│  DUE   │ │ LEARNING │ │  NEW   │
│ Items  │ │  Items   │ │ Items  │
└────────┘ └──────────┘ └────────┘
 nextReview  reps<2 OR   reps=0 &&
   ≤ now     unstable   never done
    │           │           │
    │  65%      │  25%      │  10%
    └───────────┴───────────┘
                │
                ▼
        ┌───────────────┐
        │ Session of 20 │
        │   exercises   │
        └───────────────┘
         │
         │ Priority:
         │ 1. Due items first (most important)
         │ 2. Learning items (need reinforcement)
         │ 3. New items (introduce gradually)
         │ 4. Backfill if needed
         ▼
    [ Selected Items ]
```

## Data Flow Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                          DATA FLOW                                   │
└─────────────────────────────────────────────────────────────────────┘

┌──────────────┐
│   Frontend   │
└──────────────┘
       │ ▲
       │ │
       ▼ │
┌──────────────────────────────┐
│   Socket Handler             │
│  - startPracticeSession      │◄────┐
│  - evaluateAssignmentAnswer  │     │
└──────────────────────────────┘     │
       │ ▲                            │
       │ │                            │
       ▼ │                            │
┌──────────────────────────────┐     │
│ SessionExerciseBuilder       │─────┘
│  - buildExercises()          │
│  - buildGroupedExercises()   │
└──────────────────────────────┘
       │ ▲
       │ │
       ▼ │
┌──────────────────────────────┐
│  Utility Modules             │
│  ┌──────────────────────┐    │
│  │ spacedRepetition.js  │    │
│  │ - selectSessionItems │    │
│  │ - updateSRS          │    │
│  │ - deriveQuality      │    │
│  └──────────────────────┘    │
│  ┌──────────────────────┐    │
│  │ exerciseSelection.js │    │
│  │ - selectExercise     │    │
│  │ - stageGating        │    │
│  │ - varietyPenalty     │    │
│  │ - softmaxSampling    │    │
│  └──────────────────────┘    │
│  ┌──────────────────────┐    │
│  │ exerciseScoring.js   │    │
│  │ - computeNeed        │    │
│  │ - scoreExercise      │    │
│  └──────────────────────┘    │
└──────────────────────────────┘
       │ ▲
       │ │
       ▼ │
┌──────────────────────────────┐
│   Database (MongoDB)         │
│  ┌──────────────────────┐    │
│  │ StudentAssignment    │    │
│  │ Progress             │    │
│  │  - vocabularyProgress│    │
│  │    - srs: {          │    │
│  │        repetitions   │    │
│  │        intervalDays  │    │
│  │        easeFactor    │    │
│  │        nextReviewAt  │    │
│  │        ...           │    │
│  │      }               │    │
│  │  - exerciseTypePerf  │    │
│  │  - attemptsCount     │    │
│  └──────────────────────┘    │
└──────────────────────────────┘
```

## Component Dependencies

```
SessionExerciseBuilder
         │
         ├──► spacedRepetition.js
         │         ├──► selectSessionItems()
         │         ├──► categorizeItemsBySRS()
         │         ├──► updateSRS()
         │         └──► deriveQualityScore()
         │
         ├──► exerciseSelection.js
         │         ├──► selectExerciseForItem()
         │         ├──► getAllowedExerciseTypesForStage()
         │         ├──► applyVarietyPenalty()
         │         └──► pickExerciseTypeWithSoftmax()
         │
         └──► exerciseScoring.js (existing)
                   ├──► scoreExerciseForItem()
                   ├──► computeNeed()
                   └──► GAIN_MATRIX

StudentAssignmentProgress
         │
         ├──► updateVocabularyProgress() (existing)
         └──► updateSRSState() (NEW)
                   └──► spacedRepetition.js
                            ├──► deriveQualityScore()
                            └──► updateSRS()

UI Helpers (assignmentProgressHelpers.js)
         │
         ├──► getClassifiedVocabularyForUI()
         ├──► getDueItemsForStudent()
         ├──► getAssignmentSummary()
         └──► getSRSAnalytics()
                   └──► spacedRepetition.js
                            └──► classifyItemsForUI()
```

---

These diagrams show the complete architecture and flow of the Spaced Repetition System!
