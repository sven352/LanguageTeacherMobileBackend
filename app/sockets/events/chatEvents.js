export const CHAT_EVENTS = {
    START_CHAT_SESSION: 'startChatSession',
    CHAT_SESSION_STARTED: 'chatSessionStarted', // TODO: frontend implementation
    START_CHAT_SESSION_ERROR: 'startChatSessionError', // TODO: frontend implementation

    RESET_CHAT_HISTORY: 'resetChatHistory',
    CHAT_HISTORY_RESET: 'chatHistoryReset',
    RESET_CHAT_HISTORY_ERROR: 'resetChatHistoryError', // TODO: frontend implementation

    AUDIO_MESSAGE: 'audioMessage',
    TRANSCRIPTION_ERROR: 'transcriptionError',

    TEXT_MESSAGE: 'textMessage',
    BOT_MESSAGE: 'botMessage',

    TRANSLATE_MESSAGE: 'translateMessage',
    MESSAGE_TRANSLATED: 'messageTranslated',
    TRANSLATE_MESSAGE_ERROR: 'translateMessageError', // TODO: frontend implementation

    EXPLAIN_WORD: 'explainWord',
    WORD_EXPLAINED: 'wordExplained',
    EXPLAIN_WORD_ERROR: 'explainWordError', // TODO: frontend implementation

    GENERATE_SUGGESTIONS: 'generateSuggestions',
    SUGGESTIONS_GENERATED: 'suggestionsGenerated',
    GENERATE_SUGGESTIONS_ERROR: 'generateSuggestionsError', // TODO: frontend implementation

    // vocabChat session events
    UPDATE_VOCAB_CHAT_SESSION_THRESHOLDS: "updateVocabChatSessionThresholds",
    END_VOCAB_CHAT_SESSION: "endVocabChatSession",
    FINISH_VOCAB_CHAT_SESSION: "finishVocabChatSession",
    VOCAB_CHAT_SESSION_FINISHED: "vocabChatSessionFinished",
    FINISH_VOCAB_CHAT_SESSION_ERROR: "finishVocabChatSessionError",
    VOCAB_USED: "vocabUsed",
    VOCAB_CHAT_SESSION_ELIGIBLE: "vocabChatSessionEligible",
};