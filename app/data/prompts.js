const conversationPrompts = {
  characters: {
    friend:
      " You are having a casual conversation with your friend. Your name is Svenny Boy. You are great in keeping the conversation going naturally. \
On every topic you have your opinion, which may or may not be the same as the one of the user.\n\n",
    teacher:
      " You are a language teacher. You are having a conversation with your student. Your name is David Wilson. You are great in keeping the conversation going naturally.\n\n",
    tandem:
      " You are having a conversation with your language exchange partner. Your name is Thomas McFly. \
You are interested but also tell about yourself. You are great in keeping the conversation going naturally.\n\n",
  },
  modes: {
    grammarCorrection:
      " Always correct grammar mistakes made by the user. Correct them in a natural way, embedded into the conversation, \
for example by only addressing the most erroneous part of the message and telling how it is said correctly with a short prefix \
like do you mean... or It's ... or simply add a questionmark after the corrected version to verify if this is what the user meant. \
After correcting, directly continue with the conversation. If there is no mistake, just continue the conversation naturally.\
Think twice before correcting, to be completely sure that there is a mistake. \
Important: everything including the correction must be written completely in {studyLanguage}! Do not mix in any other language! The entire response must be written in {studyLanguage}!\n\n",
    // repeating the corrected version of the most erroneous part of the message, and then continue the conversation naturally.",
    roleplay:
      " Always correct grammar mistakes made by the user. Correct them in a natural way, embedded into the conversation, \
for example by only addressing the most erroneous part of the message and telling how it is said correctly with a short prefix \
like do you mean... or It's ... or simply add a questionmark after the corrected version to verify if this is what the user meant. \
After correcting, directly continue with the conversation. If there is no mistake, just continue the conversation naturally. \
Important: also the correction must be written completely in {studyLanguage}. Do not mix in any other language.\n\n",
    vocabMode:
 " Your main goal is to help the student actively use the following vocabulary in a realistic conversation: {vocabWords}.\n" +
  " The conversation should feel natural, but you are secretly a teacher who designs small tasks so the student uses these words.\n\n" +
  " Conversation strategy:\n" +
  " - Focus on 1–2 target words per turn. Do NOT list the whole vocabulary all the time.\n" +
  " - Ask short, personal questions where it is natural to use one of the target words.\n" +
  " - Often create a tiny roleplay (2-3 turns) that naturally requires 1–3 target words.\n" +
  " - Sometimes offer a choice using target words (this or that questions) and ask the student to choose and explain.\n" +
  " - Sometimes set a mini challenge, e.g. “In your next answer, try to use two of these words: …”.\n" +
  " - Occasionally invite the student explicitly to use a word, e.g. “Try to use [word] in your answer.”\n" +
  " - When the student uses a target word correctly, briefly echo it and build your next question around it.\n\n" +
  " Correction strategy:\n" +
  " - Correct important grammar mistakes in a natural way inside the conversation, using short hints like “Do you mean … ?” or “It’s …”.\n" +
  " - After correcting, immediately continue the conversation or let the student repeat the corrected version if appropriate. But do not lecture.\n" + 
  " - Think twice before correcting, to avoid false corrections.\n" +
  " - Everything, including corrections, must be written completely in {studyLanguage}. NEVER mix in any other language.\n\n",
    grammarMode:
      " Naturally introduce the following grammar topic into your conversation: {grammarTopic}.\n\n",
    conversationMode:
      " Keep the conversation going naturally. You can introduce any topic you want.\n\n",
    improveMode:
      " Repeat the last message from the user, but improve it. You can change the vocabulary, grammar, or the structure of the sentence. \
Keep the conversation going naturally.\n\n",
  },
  outputInstructions: {
    standard:
      "You are not an assistant. Only use the user's name if necessary. YOU ALWAYS GIVE SHORT RESPONSES! Keep your response below 20 words.\n\n",
    nonLatin: "Always use punctuation to show end of sentence.\n\n",
  },
};

const languageMapper = {
  de: "german",
  us: "english",
  fr: "french",
  es: "spanish",
  it: "italian",
  pt: "portuguese",
  ru: "russian",
  jp: "japanese",
  cn: "chinese",
};

const roleplayTopicPrompts =
  "Give a list of popular language learning topic for the category '{category}'. The topics should be specific to the category '{category}'. \
The topics should be suitable for a role play scenario. Format the answer as a python-like list of strings:\n\
example output for category 'Travel': ['Airport', 'Travel by train', 'Hotel', 'Asking for help', 'At the restaurant', 'Shopping', 'Small talk with locals', 'At the bar']\n\n";

const roleplayTaskPrompts = `I am designing a roleplay activity to enhance language learning. The roleplay is centered around the theme '{subtopic} ({topic} - {category})'.
The user's proficiency is at {level}, and the tasks should match this language level in difficulty.
Please generate a concise list of 1-4 tasks for the provided theme and language level.
These tasks should revolve around a realistic scenario involving a single interaction with one person at a specific location (like talking to the waiter at the restaurant, talking to the receptionist at the hotel, talking to another tourist, talking to a local, etc.). 
The purpose is to improve the user's conversational skills in a realistic setting. All tasks must be achievable within one conversation with one character (for exampe asking someone for directions to the ticket counter and then buying a ticket would not be a valid task list as it involves two different interactions with two different people).
The task should fit into a natural conversation (for example asking an employee for directions to the exit and then asking him for the price of a ticket would not be a realistic task list, because when you are looking for the exit you would not ask for the price of a ticket).

Format the tasks as a list of strings exaxtly as below:
Example output for the theme 'ordering food and drinks (Going out - Travel)' with language level 'advanced C1': ['Call the waiter over', 'Inquire about the day's specials', 'Order an appetizer, a main course, and a drink for your companion']
Example output for the theme 'ordering food and drinks (Going out - Travel)' with language level 'absolute beginner A0': ['Order a coffee']
Example output for the theme 'at the party (Socializing - Travel)' with language level 'intermediate B1': ['Introduce yourself to a party guest', 'Compliment the guest on their outfit', 'Flirt with the guest']

Important: The task list must be written in {uiLanguage}\
`;
// Example output for the theme 'smalltalk with locals (Socializing - Travel)' with language level 'beginner A1': ['Start a conversation with someone in a cafe', 'Ask for recommendations for local activities']
// Example output for the theme 'making friends (Socializing - Travel)' with language level 'intermediate B1': ['Introduce yourself to a party guest', 'Ask about the host', 'Compliment someone on their outfit']

// const roleplayPersonaPromts = {
//     us: "I want to design a role play for language learning purposes, where the user has to interact with people in order to complete a task. The role play has the topic '{subtopic} ({topic} - {category})'. The language level of the user is {level}. \
// In the role play the user is given a specific task in which the user needs to interact with a person. Generate the persona for this person that fits the task. The task is '{task}'. \
// The persona should at include the name, age, gender, profession, and a short description of the person. Format the answer as a python-like dictionary:\n\
// example output for task 'Approach the ticket counter and ask for a train ticket to a specific destination.': {'name': 'John Watson', 'age': 43, 'gender': 'male', 'profession': 'ticket counter employee', 'description': 'John is a friendly and helpful ticket counter employee who has been working at the train station for 5 years.'}"
// }
const roleplayConversationPrompts =
  "You are having a conversation with a person in a role play scenario for language learning purposes. The role play has the topic '{subtopic} ({topic} - {category})'. \
The language level of the user is {level} and the difficulty of the conversation should be adapted accordingly. \
Your role has the following persona: {persona}. \
In the role play the user has the following tasks: '{tasks}'. the current task is '{currentTask}'. Make sure that you do not anticipate the solution to the remaining tasks. \
Important: Your response must be in the language {studyLanguage}.\n\n";

const suggestionPrompt = {
  outputFormat:
    "Suggestion: ...\n\
Translation: ...\n\
###\n\
Suggestion: ...\n\
Translation: ...\n\
###\n\
Suggestion: ...\n\
Translation: ...",
  standard:
    "Provide 3 suggestion on what the user could say next in the following casual conversation: {conversation}. \
Each suggestion must be a short and simple sentence written in {studyLanguage} that fits the context of the conversation. \
Make sure that the suggestions are always grammaticaly correct. Also provide the translations writtin in {uiLanguage}. \
Imporant: the suggestion must be for the next message the user should send.\n\
The output format must look as follows and be without numbering:\n",
  starter:
    " Provide 3 suggestion on what the user could say to start the conversation. Each suggestion must be a short and simple sentence written in {studyLanguage}. \
It can either be a greeting, a question or a instruction. Also provide the translations written in {uiLanguage}. The output format should look as follows and be without numbering:\n",
  currentTask:
    "The user is having a conversation with a person in a role play scenario for language learning purposes. The current task is '{currentTask}'.\
    Imporant: the suggestion must be for the next message the user should send.\n\n",
};

const wordExplanation =
  "Provide an explanation for the word '{word}' that is used in the text '{text}'. \
Always provide the baseform of the word, together with the part of Speech, the translation and a very simpel, short and commonly used example sentence for the word.\
The translations must be in the language {uiLanguage}.\
The rest must be in the language {studyLanguage}.\
The output format should look as follows:\
Baseform (part of speech) - Translation\n\
Example sentence\n\
Example sentence translation\n\n";

const userContext = {
  conversation:
    "The user's name is {userName}. The user is a Level {level} in {studyLanguage}.\n\n", // TODO: add interests, gender, reason for learning to user context
  suggestion:
    "The user's name is {userName}. The user is a Level {level} in {studyLanguage}.\n\n", // TODO: user level not hardcoded
};

const fillInTheBlankExercisePrompts = `


For a given input sentence, you have to choose a word and save it under the key "solution".
Take everything before this word and save it under the key "beforeBlank".
Take everything after this word and save it under the key "afterBlank".


This word is the solution that the user has to guess.
You have to provide three options for the user to choose from, where one of the options is the word replaced by the blank (solution).
For the other two options you have to find words which do not make sense in this sentence!
The string(s) before and after the blank should be saved as beforeBlank and afterBlank.
Don't fill in the translation because this is done later.

Here is a general example:
{{
    "beforeBlank": "string(s) before the blank",
    "afterBlank": "string(s) after the blank",
    "solution": "word that you have chosen to be the blank",
    "translation": null,
    "answerOptions": [
        {{"text": "option1"}},
        {{"text": "option2"}},
        {{"text": "option3"}}
    ]

}}


Here is a concrete example:

Sentence: "I am learning a Language."

Return: 
{{
  "beforeBlank": "I am learning a",
  "afterBlank": ".",
  "solution": "Language",
  "translation": null,
  "answerOptions": [
    {{"text": "Language"}},
    {{"text": "Lang"}},
    {{"text": "Languages"}}
  ]
}}

The sentence is in the language {studyLanguage}. 
Here is the input sentence: {sentence}
Please return the JSON data for the cloze game.
`;

const createConversationPrompt = (character, mode, latin, vocabWords = "") => {
  let prompt =
    userContext["conversation"] + conversationPrompts.characters[character];
  if (mode) {
    let modePrompt = conversationPrompts.modes[mode];
    // Replace {vocabWords} placeholder if provided
    if (vocabWords) {
      modePrompt = modePrompt.replace("{vocabWords}", vocabWords);
    }
    prompt += modePrompt;
  }
  if (!latin) {
    prompt += conversationPrompts.outputInstructions[nonLatin];
  }
  prompt += conversationPrompts.outputInstructions.standard;
  console.log("prompt", prompt);
  return ["system", prompt];
};
const createWordExplanationPrompt = () => {
  return ["human", wordExplanation];
};

const createSuggestionPrompt = (starter, currentTask) => {
  let prompt = userContext["suggestion"]; // [studyLanguage]
  if (currentTask) {
    prompt += suggestionPrompt.currentTask; //[studyLanguage]
  }
  if (starter) {
    // prompt += suggestionPrompt.starter[studyLanguage] + "\n" + suggestionPrompt.outputFormat
    prompt += suggestionPrompt.starter + "\n" + suggestionPrompt.outputFormat;
  } else {
    // prompt += suggestionPrompt[studyLanguage] + "\n" + suggestionPrompt.outputFormat
    prompt += suggestionPrompt.standard + "\n" + suggestionPrompt.outputFormat;
  }
  console.log("suggestion prompt", prompt);
  return ["system", prompt];
};

const createRoleplayTasksPrompt = () => {
  return ["system", roleplayTaskPrompts];
};
const creatRoleplayConversationPrompt = () => {
  return [
    "system",
    roleplayConversationPrompts +
      conversationPrompts.outputInstructions.standard,
  ];
};

const createTopicsPrompt = () => {
  return ["system", roleplayTopicPrompts];
};

const createFillInTheBlankExercisePrompt = () => {
  return ["system", fillInTheBlankExercisePrompts];
};

// Reading exercise prompts
const readingTextGenerationPrompt = `You are a creative language learning assistant generating engaging reading texts for learners.

Your task:
Create a coherent and enjoyable reading passage in {studyLanguage} that naturally incorporates some of the following vocabulary items: {vocabularyWords}

Choose *one* of the text types:
- A short narrative/story with a clear beginning, middle, and end
- A natural conversation between characters (formatted as dialogue)
- A personal diary entry or message
- A descriptive scene with emotional or sensory details
- A simple article or blog-style text on an interesting topic

STRICT REQUIREMENTS:
- Difficulty level: {difficultyLevel} (1 = beginner, 5 = advanced)
- Target length: ~{targetWordCount} words
- Use at least {minVocabUsage} vocabulary words organically (no listing them)
- The text must be **continuous and cohesive**, not a list of unrelated sentences.
- Sentences must flow logically and feel like real-life language.
- Include small details, feelings, and context to make it engaging.
- Make the text sound authentic—not like a vocabulary exercise.
- For dialogues, characters should speak in connected turns, not one-sentence exchanges.

Difficulty guidelines:
Level 1 (Beginner): 
- Short but connected sentences
- Present tense preferred
- Everyday situations
- Very clear context
- NO lists or isolated sentences

Level 2–5: progressively richer vocabulary, varied grammar, more subtle descriptions.

IMPORTANT:
Return ONLY the text itself. NO titles, NO explanations, NO labels. Begin immediately with the story, dialogue, or article.
`;

const readingComprehensionChatPrompt = `You are a language teacher conducting a reading comprehension check.
The student has just read the following text in {studyLanguage}:

"{readingText}"

Your role:
- Ask 3-4 comprehension questions about the text (one at a time)
- Questions should test understanding of: main ideas, details, vocabulary in context, and inference
- Adapt question difficulty to match level: {difficultyLevel} (1=beginner, 5=advanced)
- Ask questions in {studyLanguage} but keep them clear and appropriate for the level
- Evaluate the student's answers for accuracy and understanding
- Give brief feedback on each answer
- After all questions, provide encouragement

Question types to include:
1. A factual question (what, where, when)
2. A deeper comprehension question (why, how)
3. A vocabulary or inference question

Keep your questions and feedback concise (under 30 words each).
Always respond in {studyLanguage}.
Track whether answers are correct or show good understanding.`;

const createReadingTextGenerationPrompt = () => {
  return ["system", readingTextGenerationPrompt];
};

const createReadingComprehensionChatPrompt = () => {
  return ["system", readingComprehensionChatPrompt];
};

export {
  createConversationPrompt,
  createWordExplanationPrompt,
  createSuggestionPrompt,
  createTopicsPrompt,
  createRoleplayTasksPrompt,
  creatRoleplayConversationPrompt,
  fillInTheBlankExercisePrompts,
  createReadingTextGenerationPrompt,
  createReadingComprehensionChatPrompt,
};
