
import dbService from "../dbService.js";

class Tutor {
    constructor() {
        this.modules = [];
    }
    services = new dbService();

    async selectNewTopics() {
        try {
            const grammarTopicsInProgress = await this.services.getUserGrammerTopics();
            const vocaburyTopicsInProgress = await this.services.getUserVocabularyTopics();
            const grammarTopics = await this.services.getGrammerTopics();
            const vocabularyTopics = await this.services.getVocabularyTopics();

            // If grammarTopicsInProgress is empty, select a new grammar topic
            if (grammarTopicsInProgress.length === 0) {
                const newGrammarTopic = grammarTopics.find(topic => 
                    !grammarTopicsInProgress.some(inProgress => inProgress.user_grammar_topic_id === topic.grammar_topic_id)
                );
                if (newGrammarTopic) {
                    this.modules.push({
                        type: "grammar",
                        topic: newGrammarTopic
                    });
                }
            } else {
                this.modules.push(...grammarTopicsInProgress.map(topic => ({
                    type: "grammar",
                    topic
                })));
            }

            // If vocaburyTopicsInProgress is empty, select a new vocabulary topic
            if (vocaburyTopicsInProgress.length === 0) {
                const newVocabTopic = vocabularyTopics.find(topic => 
                    vocaburyTopicsInProgress.some(inProgress => 
                        inProgress.user_vocab_topic_id != topic.vocab_topic_id || inProgress.status === 'not_started'
                    )
                );
                if (newVocabTopic) {
                    this.modules.push({
                        type: "vocabulary",
                        topic: newVocabTopic
                    });
                }
            } else {
                this.modules.push(...vocaburyTopicsInProgress
                    .filter(topic => topic.status !== 'mastered')
                    .map(topic => ({
                        type: "vocabulary",
                        topic
                    })));
            }

            return this.modules;
        } catch (error) {
            console.error("Error selecting new topics:", error);
            throw error;
        }
    }
}

export default Tutor;
