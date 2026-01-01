/**
 * Spaced Repetition System (SRS) Utilities
 * 
 * Implements SM-2 algorithm for vocabulary learning with quality-based updates.
 * Handles item selection for practice sessions based on SRS state.
 */

// ============================================================================
// CONSTANTS AND CONFIGURATION
// ============================================================================

/**
 * Default session size
 */
export const DEFAULT_SESSION_SIZE = 20;

/**
 * Maximum interval between reviews (in days)
 * Capped at 180 days (6 months) for vocabulary learning
 */
export const MAX_INTERVAL_DAYS = 180;

/**
 * Session item distribution ratios (can be overridden)
 */
export const DEFAULT_SESSION_RATIOS = {
  due: 0.65,        // 65% from due items (most important)
  learning: 0.25,   // 25% from learning items
  new: 0.10         // 10% from new items
};

/**
 * Exercise type difficulty tiers for quality capping
 */
export const COMPREHENSION_EXERCISES = [
  'read_translate',
  'listen_translate',
  'repeat_after_me'
];

export const PRODUCTION_EXERCISES = [
  'translate_speak',
  'read_out_loud',
  'translate_write',
  'transcribe'
];

// ============================================================================
// CORE SRS FUNCTIONS
// ============================================================================

/**
 * Derive quality score (0-5) from exercise evaluation result.
 * Maps correctness to SM-2 quality values.
 * 
 * @param {Object} params
 * @param {boolean} params.isCorrect - Whether answer was correct
 * @param {string} params.exerciseType - Type of exercise completed
 * @param {boolean} [params.usedHint] - Whether user needed a hint
 * @returns {number} Quality score 0-5
 */
export function deriveQualityScore({
  isCorrect,
  exerciseType,
  usedHint = false
}) {
  let q = 0;

  if (!isCorrect) {
    // Incorrect or "didn't know" responses
    q = usedHint ? 1 : 0;
  } else {
    // Correct responses
    if (usedHint) {
      q = 3; // Correct but needed help
    } else {
      q = 5; // Fully correct
    }
  }

  // Cap quality based on exercise difficulty
  // if (COMPREHENSION_EXERCISES.includes(exerciseType)) {
  //   // Easier comprehension exercises max out at q=4
  //   q = Math.min(q, 4);
  // }
  // Production exercises can reach full quality of 5

  return q;
}

/**
 * Update SRS state based on SM-2 algorithm.
 * 
 * @param {Object} state - Current SRS state
 * @param {number} q - Quality score (0-5)
 * @param {Date} now - Current timestamp
 * @returns {Object} Updated SRS state
 */
export function updateSRS(state, q, now = new Date()) {
  let { repetitions, intervalDays, easeFactor } = state;

  // Ensure all values are valid numbers
  repetitions = Number(repetitions) || 0;
  intervalDays = Number(intervalDays) || 0;
  easeFactor = Number(easeFactor) || 2.5;

  // Cap incoming intervalDays if corrupted (safety check)
  if (intervalDays > MAX_INTERVAL_DAYS) {
    console.warn(`[updateSRS] Capping corrupted intervalDays ${intervalDays} to ${MAX_INTERVAL_DAYS}`);
    intervalDays = MAX_INTERVAL_DAYS;
  }

  // SM-2 Algorithm
  if (q < 3) {
    // Failed review - reset repetitions
    repetitions = 0;
    intervalDays = 1;
  } else {
    // Successful review - increase interval
    if (repetitions === 0) {
      intervalDays = 1;
    } else if (repetitions === 1) {
      intervalDays = 3;
    } else {
      intervalDays = Math.round(intervalDays * easeFactor);
      // Cap at maximum interval to prevent unbounded growth
      intervalDays = Math.min(intervalDays, MAX_INTERVAL_DAYS);
    }
    repetitions += 1;
  }

  // Update ease factor
  easeFactor = easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  easeFactor = Math.max(1.3, easeFactor); // Don't let it drop too low

  // Ensure intervalDays is a valid number
  if (!Number.isFinite(intervalDays) || intervalDays < 0) {
    intervalDays = 1;
  }

  // Calculate next review date with validation
  const timestamp = now.getTime();
  if (!Number.isFinite(timestamp)) {
    throw new Error('Invalid date provided to updateSRS');
  }
  const nextReviewTimestamp = timestamp + intervalDays * 24 * 60 * 60 * 1000;
  const nextReviewAt = new Date(nextReviewTimestamp);

  // Validate the created date
  if (isNaN(nextReviewAt.getTime())) {
    throw new Error(`Invalid nextReviewAt created: timestamp=${timestamp}, intervalDays=${intervalDays}`);
  }

  // Ensure consecutiveFails is a valid number
  const consecutiveFails = Number(state.consecutiveFails) || 0;

  console.log('[updateSRS] Updated SRS state:', {
    repetitions,
    intervalDays,
    easeFactor,
    nextReviewAt,
    lastReviewAt: now,
    lastResultQuality: q,
    consecutiveFails: q < 3 ? consecutiveFails + 1 : 0
  });

  return {
    repetitions,
    intervalDays,
    easeFactor,
    nextReviewAt,
    lastReviewAt: now,
    lastResultQuality: q,
    consecutiveFails: q < 3 ? consecutiveFails + 1 : 0
  };
}

/**
 * Initialize SRS state for a new vocabulary item.
 * 
 * @returns {Object} Initial SRS state
 */
export function initializeSRS() {
  return {
    repetitions: 0,
    intervalDays: 0,
    easeFactor: 2.5,
    nextReviewAt: null,
    lastReviewAt: null,
    lastResultQuality: null,
    consecutiveFails: 0
  };
}

// ============================================================================
// ITEM SELECTION FOR PRACTICE SESSIONS
// ============================================================================

/**
 * Categorize vocabulary items based on their SRS state.
 * 
 * @param {Array} items - Array of vocabulary progress objects with SRS state
 * @param {Date} now - Current timestamp
 * @returns {Object} Categorized items { due, learning, new }
 */
export function categorizeItemsBySRS(items, now = new Date()) {
  const dueItems = [];
  const learningItems = [];
  const newItems = [];

  console.log(`[SRS categorizeItemsBySRS] Processing ${items.length} items`);

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const srs = item.srs || initializeSRS();

    // Log first item for debugging
    if (i === 0) {
      console.log('[SRS categorizeItemsBySRS] First item:', {
        hasItem: !!item,
        hasSRS: !!item.srs,
        srsState: srs,
        vocabularyItemId: item.vocabularyItemId,
        _id: item._id
      });
    }

    if (!srs.lastReviewAt && srs.repetitions === 0) {
      // Never practiced
      newItems.push(item);
    } else if (srs.nextReviewAt && new Date(srs.nextReviewAt) <= now) {
      // Due for review
      dueItems.push(item);
    } else if (srs.repetitions > 0 && srs.repetitions < 8) {
      // Learning phase (items with some practice but not yet well-established)
      // Increased threshold from 2 to 8 to include more items for practice
      learningItems.push(item);
    } else if (srs.nextReviewAt && srs.nextReviewAt > now) {
      // Scheduled for future, but check if unstable OR just include for maintenance practice
      if (shouldIncludeUnstableItem(srs)) {
        learningItems.push(item);
      } else {
        // Well-learned items - could still be practiced for maintenance
        // Add to learning pool so they can be selected if needed
        learningItems.push(item);
      }
    } else {
      // Default to learning category if unclear
      learningItems.push(item);
    }
  }

  console.log(`[SRS categorizeItemsBySRS] Categorized: ${newItems.length} new, ${learningItems.length} learning, ${dueItems.length} due`);

  return { dueItems, learningItems, newItems };
}

/**
 * Check if an item should be included despite not being due,
 * due to unstable performance.
 * 
 * @param {Object} srs - SRS state
 * @returns {boolean} Whether to include in learning
 */
function shouldIncludeUnstableItem(srs) {
  return (
    srs.lastResultQuality !== null && srs.lastResultQuality <= 2 ||
    srs.consecutiveFails >= 1 ||
    srs.easeFactor < 1.7
  );
}

/**
 * Select items for a practice session based on SRS state.
 * 
 * @param {Array} items - Array of vocabulary progress objects with SRS
 * @param {Object} options - Configuration options
 * @param {number} [options.sessionSize] - Target number of items
 * @param {Object} [options.ratios] - Distribution ratios { due, learning, new }
 * @param {Date} [options.now] - Current timestamp (for testing)
 * @returns {Array} Selected vocabulary items for session
 */
export function selectSessionItems(items, options = {}) {
  const {
    sessionSize = DEFAULT_SESSION_SIZE,
    ratios = DEFAULT_SESSION_RATIOS,
    now = new Date()
  } = options;

  // Categorize items
  const { dueItems, learningItems, newItems } = categorizeItemsBySRS(items, now);

  console.log('[SRS] Item distribution:', {
    total: items.length,
    due: dueItems.length,
    learning: learningItems.length,
    new: newItems.length
  });

  // Calculate target counts
  let dueCount = Math.round(sessionSize * ratios.due);
  let learningCount = Math.round(sessionSize * ratios.learning);
  let newCount = Math.round(sessionSize * ratios.new);

  // Select items, filling shortfalls from other categories
  const selected = [];

  // 1. Add due items (highest priority)
  const selectedDue = selectRandomItems(dueItems, dueCount);
  selected.push(...selectedDue);

  // 2. Add learning items
  const learningNeeded = Math.min(learningCount, sessionSize - selected.length);
  const selectedLearning = selectRandomItems(learningItems, learningNeeded);
  selected.push(...selectedLearning);

  // 3. Add new items
  const newNeeded = Math.min(newCount, sessionSize - selected.length);
  const selectedNew = selectRandomItems(newItems, newNeeded);
  selected.push(...selectedNew);

  const usedIds = new Set(selected.map(item => item.vocabularyItemId.toString()));

  // 4. Fill remaining slots if we haven't hit sessionSize
  if (selected.length < sessionSize) {
    const remaining = sessionSize - selected.length;

    // Try to fill from remaining due items
    const remainingDue = dueItems.filter(item =>
      !usedIds.has(item.vocabularyItemId.toString())
    );
    const extraDue = selectRandomItems(remainingDue, remaining);
    selected.push(...extraDue);
    for (const id of extraDue.map(item => item.vocabularyItemId.toString())) {
      usedIds.add(id);
    }
  }

  if (selected.length < sessionSize) {
    const remaining = sessionSize - selected.length;

    // Try to fill from remaining learning items
    const remainingLearning = learningItems.filter(item =>
      !usedIds.has(item.vocabularyItemId.toString())
    );
    const extraLearning = selectRandomItems(remainingLearning, remaining);
    selected.push(...extraLearning);
  }

  if (selected.length < sessionSize) {
    const remaining = sessionSize - selected.length;

    // Try to fill from remaining new items
    const remainingNew = newItems.filter(item =>
      !usedIds.has(item.vocabularyItemId.toString())
    );
    const extraNew = selectRandomItems(remainingNew, remaining);
    selected.push(...extraNew);
  }


  console.log('[SRS] Session selection:', {
    target: sessionSize,
    selected: selected.length,
    breakdown: {
      due: selectedDue.length,
      learning: selectedLearning.length,
      new: selectedNew.length
    }
  });

  return selected;
}

/**
 * Select random items from array without replacement.
 * 
 * @param {Array} items - Items to select from
 * @param {number} count - Number to select
 * @returns {Array} Selected items
 */
function selectRandomItems(items, count) {
  if (items.length <= count) {
    return [...items];
  }

  const shuffled = [...items].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

// ============================================================================
// UI BUCKET CLASSIFICATION
// ============================================================================

/**
 * Classify vocabulary items into UI buckets for dashboard display.
 * 
 * @param {Array} items - Array of vocabulary progress objects with SRS
 * @param {Date} now - Current timestamp
 * @returns {Object} Classified items { due, notSure, recentlyLearned, notStarted }
 */
export function classifyItemsForUI(items, now = new Date()) {
  const due = [];           // "Fällig" - due for review
  const notSure = [];       // "Noch nicht sicher" - unstable performance
  const recentlyLearned = []; // "Zuletzt gelernt" - recently practiced
  const notStarted = [];    // "Noch offen" - not yet started

  const RECENT_HOURS = 48; // Consider "recent" if within 48 hours
  const recentThreshold = new Date(now.getTime() - RECENT_HOURS * 60 * 60 * 1000);

  for (const item of items) {
    const srs = item.srs || initializeSRS();

    // Check if not started - this is the only exclusive bucket
    if (srs.repetitions === 0 && !srs.lastReviewAt) {
      notStarted.push(item);
      continue; // Skip other buckets for not started items
    }

    // For all other items, check all applicable buckets (items can be in multiple)

    // Check if due
    if (srs.nextReviewAt && new Date(srs.nextReviewAt) <= now) {
      due.push(item);
    }

    // Check if unstable performance
    const isUnstable = (
      srs.lastResultQuality !== null && srs.lastResultQuality <= 2 ||
      srs.consecutiveFails >= 2 ||
      srs.easeFactor < 1.7
    );
    // console.log('[classifyItemsForUI] Item SRS state: lastResultQuality=', srs.lastResultQuality, 'consecutiveFails=', srs.consecutiveFails, 'easeFactor=', srs.easeFactor, 'isUnstable=', isUnstable);

    if (isUnstable) {
      notSure.push(item);
    }

    // Check if recently learned
    if (
      srs.repetitions >= 1 &&
      srs.lastReviewAt &&
      new Date(srs.lastReviewAt) >= recentThreshold
    ) {
      recentlyLearned.push(item);
    }
  }

  // console.log('[classifyItemsForUI] Classification complete:', {
  //   totalItems: items.length,
  //   due: due.length,
  //   notSure: notSure.length,
  //   recentlyLearned: recentlyLearned.length,
  //   notStarted: notStarted.length
  // });

  return {
    due,
    notSure,
    recentlyLearned,
    notStarted
  };
}

// ============================================================================
// EXPORTS
// ============================================================================

export default {
  // Constants
  DEFAULT_SESSION_SIZE,
  DEFAULT_SESSION_RATIOS,
  MAX_INTERVAL_DAYS,
  COMPREHENSION_EXERCISES,
  PRODUCTION_EXERCISES,

  // Core functions
  deriveQualityScore,
  updateSRS,
  initializeSRS,

  // Session selection
  categorizeItemsBySRS,
  selectSessionItems,

  // UI buckets
  classifyItemsForUI
};
