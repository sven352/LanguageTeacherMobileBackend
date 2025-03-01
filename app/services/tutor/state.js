import { Annotation, MessagesAnnotation } from "@langchain/langgraph";

const GraphAnnotation = Annotation.Root({
    selectedTopic: Annotation({}),
    vocabulary: Annotation({}),
    // completedTopics: Annotation([]),
    // newTopics: Annotation([]),
    // grammarTopics: Annotation([]),
    // vocabularyTopics: Annotation([]),
  })
export default GraphAnnotation;