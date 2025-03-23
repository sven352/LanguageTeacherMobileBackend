import { z } from "zod";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { RunnableSequence } from "@langchain/core/runnables";
import { StructuredOutputParser } from "langchain/output_parsers";
import jsonLlm from "../model.js"; // or wherever your LLM is

const generateWordExercises = async (userVocabAndPerformanceData, config = {}) => {
  const uiLanguage = config.configurable.uiLanguage ?? "en";
  const studyLanguage = config.configurable.studyLanguage ?? "fr";

  // console.log("WORD: userVocabAndPerformanceData", userVocabAndPerformanceData);

  const SYSTEM_TEMPLATE = ` 
You are an AI language tutor. Your task is to create divers exercises for the user. 

Here are the possible exercise properties combinations:
#########
task: 'translateWord', difficulty: 'easy', from: 'foreign', inputModality: 'audio', to: 'native', outputModality: 'choices' 
task: 'translateWord', difficulty: 'easy', from: 'foreign', inputModality: 'text', to: 'native', outputModality: 'choices' 
task: 'translateWord', difficulty: 'easy', from: 'native', inputModality: 'text', to: 'foreign', outputModality: 'choices' 
task: 'translateWord', difficulty: 'advanced', from: 'native', inputModality: 'text', to: 'foreign', outputModality: 'keyboard'
task: 'translateWord', difficulty: 'advanced', from: 'native', inputModality: 'text', to: 'foreign', outputModality: 'audio' 
task: 'repeatWord', difficulty: 'easy', from: 'foreign', inputModality: 'audio', to: 'foreign', outputModality: 'choices'
task: 'repeatWord', difficulty: 'intermediate', from: 'foreign', inputModality: 'audio', to: 'foreign', outputModality: 'keyboard'   
task: 'repeatWord', difficulty: 'intermediate', from: 'foreign', inputModality: 'audio', to: 'foreign', outputModality: 'keyboard'
task: 'repeatWord', difficulty: 'intermediate', from: 'foreign', inputModality: 'audio', to: 'foreign', outputModality: 'audio' 
task: 'repeatWord', difficulty: 'intermediate', from: 'foreign', inputModality: 'text',  to: 'foreign', outputModality: 'audio'  
#########

For each vocabulary item in the userPerformanceData, you only need to return:
- user_corpus_id (NEEDS TO BE THE SAME AS THE ORIGINAL user_corpus_id)
- difficulty ("easy", "intermediate", "advanced")
- task (string)
- from ("foreign" or "native")
- inputModality ("audio" or "text")
- to ("foreign" or "native")
- outputModality ("choices", "blocks", "text", "audio")

NOTE: The user_corpus_id needs to be the same as the original user_corpus_id.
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
      z.object({//user_corpus is not a string it is 
        user_corpus_id: z.number(),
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
  return parsedResult.exercises;; // an array of new fields
};

export default generateWordExercises;
