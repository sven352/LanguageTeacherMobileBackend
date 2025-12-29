import dotenv from "dotenv";
import {ChatOpenAI} from "@langchain/openai";
dotenv.config();
const llm = new ChatOpenAI({
    model: "gpt-4o-mini",
    // model: "gpt-4o"
    // model: "o3-mini",
    openAIApiKey: process.env.OPEN_AI_KEY,
    verbose: false,

    });

const jsonLlm = llm.bind({response_format: { type: "json_object"}});

export default jsonLlm;