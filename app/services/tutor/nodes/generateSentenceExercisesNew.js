import { z } from "zod";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { RunnableSequence } from "@langchain/core/runnables";
import { StructuredOutputParser } from "langchain/output_parsers";
import jsonLlm from "../model.js";

const generateSentenceExercises= async (userVocabAndPerformanceData, config = {}) => {
  const uiLanguage = config.configurable.uiLanguage ?? "en";
  const studyLanguage = config.configurable.studyLanguage ?? "fr";
//   console.log("SENTENCE: userVocabAndPerformanceData", userVocabAndPerformanceData);


//Your task is to create individualized exercises properties combinations for each vocabulary item based on the user's performance data.
  const SYSTEM_TEMPLATE = ` 
You are an AI language tutor. Your task is to create exercises for the user.

Here are the possible exercise properties combinations:

#########
task: 'translateSentence', difficulty: 'easy', from: 'foreign', inputModality: 'audio', to: 'native', outputModality: 'choices'
task: 'translateSentence', difficulty: 'easy', from: 'foreign', inputModality: 'text', to: 'native', outputModality: 'choices'
task: 'translateSentence', difficulty: 'easy', from: 'native', inputModality: 'text', to: 'foreign', outputModality: 'choices'
task: 'translateSentence', difficulty: 'easy', from: 'native', inputModality: 'text', to: 'foreign', outputModality: 'blocks'

task: 'translateSentence', difficulty: 'advanced', from: 'native', inputModality: 'text', to: 'foreign', outputModality: 'keyboard'
task: 'translateSentence', difficulty: 'advanced', from: 'native', inputModality: 'text', to: 'foreign', outputModality: 'audio' 

task: 'repeatSentence', difficulty: 'easy', from: 'foreign', inputModality: 'audio', to: 'foreign', outputModality: 'choices' 
task: 'repeatSentence', difficulty: 'easy', from: 'foreign', inputModality: 'audio', to: 'foreign', outputModality: 'blocks'
task: 'repeatSentence', difficulty: 'intermediate', from: 'foreign', inputModality: 'audio', to: 'foreign', outputModality: 'keyboard'
task: 'repeatSentence', difficulty: 'intermediate', from: 'foreign', inputModality: 'audio', to: 'foreign', outputModality: 'audio' 
task: 'repeatSentence', difficulty: 'intermediate', from: 'foreign', inputModality: 'text',  to: 'foreign', outputModality: 'audio' 

task: 'cloze' difficulty: 'easy', from: 'foreign', inputModality: 'text', to: 'foreign', outputModality: 'choices'
task: 'cloze' difficulty: 'easy', from: 'foreign', inputModality: 'text', to: 'foreign', outputModality: 'keyboard'
task: 'cloze' difficulty: 'easy', from: 'foreign', inputModality: 'text', to: 'foreign', outputModality: 'keyboard'
#########

For each vocabulary item in the userPerformanceData, you only need to return:
- vocabulary_item_id (NEEDS TO BE THE SAME AS THE ORIGINAL vocabulary_item_id)
- difficulty ("easy", "intermediate", "advanced")
- task (string)
- from ("foreign" or "native")
- inputModality ("audio" or "text")
- to ("foreign" or "native")
- outputModality ("choices", "blocks", "text", "audio")

NOTE: The vocabulary_item_id needs to be the same as the original vocabulary_item_id.
Return a JSON object with a single key "exercises" that is an array of these objects.

Select exercises that are intermediate or advanced in difficulty level!!!

Here is the user's performance data:
{userPerformanceData}
`;

  const promptTemplate = ChatPromptTemplate.fromMessages([
    ["system", SYSTEM_TEMPLATE],
  ]);

  const exerciseSchema = z.object({
    exercises: z.array(
      z.object({
        vocabulary_item_id: z.string(),
        difficulty: z.enum(["easy", "intermediate", "advanced"]),
        task: z.string(),
        from: z.enum(["foreign", "native"]),
        inputModality: z.enum(["audio", "text"]),
        to: z.enum(["foreign", "native"]),
        outputModality: z.enum(["choices", "blocks", "keyboard", "audio"]),
      })
    ),
  });

  const parser = StructuredOutputParser.fromZodSchema(exerciseSchema);

  const chain = RunnableSequence.from([
    { userPerformanceData: () => JSON.stringify(userVocabAndPerformanceData) },
    promptTemplate,
    jsonLlm,
    parser,
  ]);

  const parsedResult = await chain.invoke({});
  return parsedResult.exercises;
};

export default generateSentenceExercises;
