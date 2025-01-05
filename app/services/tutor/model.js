import dotenv from "dotenv";
import {ChatOpenAI} from "@langchain/openai";
dotenv.config();
console.log("OpenAI Key:", process.env.OPEN_AI_KEY);
const llm = new ChatOpenAI({
    openAIApiKey: process.env.OPEN_AI_KEY,
    });

const jsonLlm = llm.bind({response_format: { type: "json_object"}});

export default jsonLlm;