async function formatUserGrammarTopicsOverview(queryResult) {
    // Group topics and their subtopics
    const topics = queryResult.reduce((acc, entry) => {
      const { grammar_topic, grammar_subtopic, cefr_level, cefr_sublevel, status, report, grammar_topic_id } = entry;
      if (!acc[grammar_topic]) {
        acc[grammar_topic] = {
          cefrLevel: cefr_level,
          cefrSublevel: cefr_sublevel,
          subtopics: [],
        };
      }
  
      acc[grammar_topic].subtopics.push({
        grammarSubtopic: grammar_subtopic,
        status: status || "not started",
        report: report || "No user progress yet.",
        grammar_topic_id: grammar_topic_id
      });
  
      return acc;
    }, {});
  
    // Build the formatted text
    let formattedText = "";
    for (const [topic, details] of Object.entries(topics)) {
      formattedText += `**${topic}** (CEFR Level: ${details.cefrLevel}, Sublevel: ${details.cefrSublevel}):\n`;
  
      details.subtopics.forEach(({ grammarSubtopic, status, report, grammar_topic_id}, index) => {
        formattedText += `  ${grammar_topic_id}. Subtopic (subtopic_id: ${grammar_topic_id}): ${grammarSubtopic}`;
        if (status !== 'not started') {
            formattedText += "\n";
            formattedText += `     - Status: ${status}\n`;
            formattedText += `     - Report: ${report}\n`;
        }  else {
            formattedText += ` (not started)\n`;
        }
      });
  
      formattedText += "\n";
    }
  
    return formattedText;
  }
  
async function formatUserVocabularyTopicsOverview(queryResult) {
    // Group topics and their subtopics
    const topics = queryResult.reduce((acc, entry) => {
      const { vocab_topic, vocab_subtopic, cefr_level, cefr_sublevel, status, report, not_started, in_progress, mastered, vocab_topic_id } = entry;
  
      if (!acc[vocab_topic]) {
        acc[vocab_topic] = {
          cefrLevel: cefr_level,
          cefrSublevel: cefr_sublevel,
          subtopics: [],
        };
      }
  
      acc[vocab_topic].subtopics.push({
        vocabSubtopic: vocab_subtopic,
        status: status || "not started",
        report: report || "No user progress yet.",
        not_started: not_started,
        in_progress: in_progress,
        mastered: mastered,
        vocab_topic_id: vocab_topic_id
      });
  
      return acc;
    }, {});
  
    // Build the formatted text
    let formattedText = "";

    console.log("topicssss", topics)
  
    for (const [topic, details] of Object.entries(topics)) {
      formattedText += `**${topic}** (CEFR Level: ${details.cefrLevel}, Sublevel: ${details.cefrSublevel}):\n`;
  
      details.subtopics.forEach(({ vocabSubtopic, status, report, vocab_topic_id, not_started, in_progress, mastered }, index) => {
        formattedText += `  ${vocab_topic_id}. Subtopic (subtopic_id: ${vocab_topic_id}): ${vocabSubtopic}`;
        if (status !== 'not started') {
            formattedText += "\n";
            formattedText += `     - Status: ${status}\n`;
            formattedText += `     - Report: ${report}\n`;
            formattedText += `     - Number of not started words: ${not_started}, in progress: ${in_progress}, mastered: ${mastered}\n`;
        } else {
            formattedText += ` (not started)\n`;
        }
      });
  
      formattedText += "\n";
    }
  
    return formattedText;
  }
  
    export { formatUserGrammarTopicsOverview, formatUserVocabularyTopicsOverview };