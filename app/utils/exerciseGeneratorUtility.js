// utils/helpers.js

// utils/helpers.js

export function shuffleArray(array) {
  return array.sort(() => Math.random() - 0.5);
}

export function selectRandomItems(array, numItems) {
  if (array.length <= numItems) {
    return shuffleArray(array); // if the array is smaller than the number of items to select, shuffle the array and return it (without slicing)
  }
  // .slice(0. numItems) returns the first numItems of the shuffled array
  return shuffleArray(array).slice(0, numItems); // .slice(0,1) returns the first element of the suffeld array
  // .slice(0,2) returns the first two elements of the shuffled array
}
