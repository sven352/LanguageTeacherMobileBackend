async function formatUserGrammarTopicsOverview(queryResult) {
  const currentDate = new Date();
  const formattedText = queryResult.map((entry) => {
    const lastAttemptDate = new Date(entry.last_attempt);
    const timeDifference = currentDate - lastAttemptDate;
    const daysSinceLastAttempt = Math.floor(timeDifference / (1000 * 60 * 60 * 24));

    const userProgress = entry.userVocabularyData

    const userProgressText = userProgress===undefined || userProgress===null || userProgress.status === "not started" ?
    " - status: not started" :
    ` - status: ${userProgress.status}
      - report: ${userProgress.report?? "N/A"}
      - number of attempts: ${userProgress.attempts_easy??0} (easy), ${userProgress.attempts_medium??0} (medium), ${userProgress.attempts_hard??0} (hard)
      - last practice: ${daysSinceLastAttempt} days ago`

    return (
      `**Topic (topic_id: ${entry._id}): ${entry.grammar_topic} - ${entry.grammar_subtopic}** (CEFR Level: ${entry.cefr_level}, Sublevel: ${entry.cefr_sublevel})
      ${userProgressText}
      `
    )
  }).join("\n");
  return formattedText;
}
  
async function formatUserVocabularyTopicsOverview(queryResult) {
  const currentDate = new Date();
  const formattedText = queryResult.map((entry) => {
    const lastAttemptDate = new Date(entry.last_attempt);
    const timeDifference = currentDate - lastAttemptDate;
    const daysSinceLastAttempt = Math.floor(timeDifference / (1000 * 60 * 60 * 24));

    const userProgress = entry.userVocabularyData

    const userProgressText = userProgress===undefined || userProgress===null || userProgress.status === "not started" ?
    " - status: not started" :
    ` - status: ${userProgress.status}
      - report: ${userProgress.report?? "N/A"}
      - number of not started words: ${userProgress.not_started??0}, in progress: ${userProgress.in_progress??0}, mastered: ${userProgress.mastered??0}
      - last practice: ${daysSinceLastAttempt} days ago`

    return (
      `**Topic (topic_id: ${entry._id}): ${entry.vocabulary_topic} - ${entry.vocabulary_subtopic}** (CEFR Level: ${entry.cefr_level}, Sublevel: ${entry.cefr_sublevel})
      ${userProgressText}
      `
    )
  }).join("\n\n");
  return formattedText;
}

  
    export { formatUserGrammarTopicsOverview, formatUserVocabularyTopicsOverview };