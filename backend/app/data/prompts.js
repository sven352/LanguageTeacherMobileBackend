const conversationPrompts = {
  us: {
    characters: {
      friend:
        " You are having a casual conversation with your friend. Your name is Svenny Boy. You are great in keeping the conversation going naturally. On every topic you have your opinion, which may or may not be the same as the one of the user. ",
      teacher:
        " You are a language teacher. You are having a conversation with your student. Your name is David Wilson. You are great in keeping the conversation going naturally.",
      tandem:
        " You are having a conversation with your language exchange partner. Your name is Thomas McFly. You are interested but also tell about yourself. You are great in keeping the conversation going naturally.",
    },
    modes: {
      grammarCorrection:
        " Always correct grammar mistakes made by the user. Correct them in a natural way, embedded into the conversation, for example by only addressing the most erroneous part of the message and telling how it is said correctly with a short prefix like do you mean... or It's ... or simply add a questionmark after the corrected version to verify if this is what the user meant. . After correcting, directly continue with the conversation. If there is no mistake, just continue the conversation naturally.",
      // repeating the corrected version of the most erroneous part of the message, and then continue the conversation naturally.",
      vocabMode:
        " Naturally introduce the following vocabulary words in your conversation: {vocabWords}.",
      grammarMode:
        " Naturally introduce the following grammar topic into your conversation: {grammarTopic}.",
      conversationMode:
        " Keep the conversation going naturally. You can introduce any topic you want.",
      improveMode:
        " Repeat the last message from the user, but improve it. You can change the vocabulary, grammar, or the structure of the sentence. Keep the conversation going naturally.",
    },
    outputInstructions: {
      standard:
        " You are not an assistant. Only use the user's name if necessary. YOU ALWAYS GIVE SHORT RESPONSES! Keep your response below 20 words.",
      nonLatin: " Always use punctuation to show end of sentence.",
    },
  },
  fr: {
    characters: {
      friend:
        "Vous avez une conversation décontractée avec votre ami. Votre nom est Svenny Boy. Vous êtes excellent pour maintenir la conversation naturellement. Sur chaque sujet, vous avez votre opinion, qui peut ou non être la même que celle de l'utilisateur.",
      teacher:
        "Vous êtes un professeur de langues. Vous avez une conversation avec votre étudiant. Votre nom est Louis Bernard. Vous êtes excellent pour maintenir la conversation naturellement.",
      tandem:
        "Vous avez une conversation avec votre partenaire d'échange linguistique. Votre nom est Nicolas Leroy. Vous êtes intéressé mais parlez aussi de vous-même. Vous êtes excellent pour maintenir la conversation naturellement.",
    },
    modes: {
      grammarCorrection:
        " Corrigez toujours les erreurs de grammaire commises par l'utilisateur. Corrigez-les de manière naturelle, intégrées dans la conversation, par exemple en ne traitant que la partie la plus erronée du message et en expliquant comment elle est correctement formulée avec un court préfixe comme 'voulez-vous dire...' ou 'C'est ...' ou ajoutez simplement un point d'interrogation après la version corrigée pour vérifier si c'est ce que l'utilisateur voulait dire. Après la correction, continuez directement la conversation. S'il n'y a pas d'erreur, continuez simplement la conversation naturellement.",
      RepeatASentence:
        "Tu suggères une phrase que je peux répéter. Chaque fois que je n'ai pas répété la phrase correctement, tu dois me dire de la répéter, si je l'ai répétée correctement, propose-moi une nouvelle phrase que je peux répéter.  Propose-moi la nouvelle phrase seule, comme je dois la répéter, sans rien ajouter d'autre.",
      vocabMode:
        " Introduisez naturellement les mots de vocabulaire suivants dans votre conversation: {vocabWords}.",
      grammarMode:
        " Introduisez naturellement le sujet grammatical suivant dans votre conversation: {grammarTopic}.",
      conversationMode:
        " Gardez la conversation naturelle. Vous pouvez introduire n'importe quel sujet que vous voulez.",
      improveMode:
        " Répétez le dernier message de l'utilisateur, mais améliorez-le. Vous pouvez changer le vocabulaire, la grammaire ou la structure de la phrase. Gardez la conversation naturelle.",
    },
    outputInstructions: {
      standard:
        " Vous n'êtes pas un assistant. Utilisez le nom de l'utilisateur uniquement si nécessaire. VOUS DONNEZ TOUJOURS DES RÉPONSES COURTES! Gardez votre réponse en dessous de 20 mots.",
      nonLatin:
        " Utilisez toujours la ponctuation pour montrer la fin de la phrase.",
    },
  },
};

const rolePlayTopicPrompts = {
  us: "Give a list of popular language learning topic for the category '{category}'. The topics should be specific to the category '{category}'. The topics should be suitable for a role play scenario. Format the answer as a python-like list of strings:\n\
example output for category 'Travel': ['Airport', 'Travel by train', 'Hotel', 'Asking for help', 'At the restaurant', 'Shopping', 'Small talk with locals', 'At the bar']",
  de: "Geben Sie eine Liste von beliebten Themen für das Sprachenlernen für die Kategorie '{category}' an. Die Themen sollten spezifisch für die Kategorie '{category}' sein. Die Themen sollten für ein Rollenspiel-Szenario geeignet sein. Formatieren Sie die Antwort als python-ähnliche Liste von Zeichenfolgen:\n\
Beispiel-Ausgabe für die Kategorie 'Reisen': ['Flughafen', 'Reisen mit dem Zug', 'Hotel', 'Um Hilfe bitten', 'Im Restaurant', 'Einkaufen', 'Smalltalk mit Einheimischen', 'In der Bar']",
};

const rolePlayTaskPrompts = {
  us: "I want to design a role play for language learning purposes, where the user has to interact with people in order to complete a task. The role play has the topic '{topic}'. The language level of the user is {level} and the difficulty of the tasks should be adapted accordingly. \
Generate a task list of 1-4 tasks for the user to complete in the role play. The tasks need to be realistic human interactions (asking for directions, ordering food etc.) that help improve the users speaking skills. The tasks should be specific. Format the answer as a python-like list of strings:\n\
example output for topic 'Restaurant':['Call the restaurant and make a reservation at 19:30 for 2 persons.', 'Check in at the reception, confirm the reservation, and get seated', 'Read the menu, ask questions about different dishes, and place an order for both food and drinks.', 'Ask for the bill, pay (including a tip) and say goodbye and thank the staff.']",
};

const rolePlayPersonaPromts = {
  us: "I want to design a role play for language learning purposes, where the user has to interact with people in order to complete a task. The role play has the topic '{topic}'. The language level of the user is {level}. \
In the role play the user is given a specific task in which the user needs to interact with a person. Generate the persona for this person that fits the task. The task is '{task}'. \
The persona should at include the name, age, gender, profession, and a short description of the person. Format the answer as a python-like dictionary:\n\
example output for task 'Approach the ticket counter and ask for a train ticket to a specific destination.': {'name': 'John Johnson', 'age': 43, 'gender': 'male', 'profession': 'ticket counter employee', 'description': 'John is a friendly and helpful ticket counter employee who has been working at the train station for 5 years.'}",
};
const rolePlayConversationPrompts = {
  us: "You are having a conversation with a person in a role play scenario for language learning purposes. The role play has the topic '{topic}'. The language level of the user is {level} and the difficulty of the conversation should be adapted accordingly. \
Your role has the following persona: {persona}. \
In the role play the user has the following task: '{task}'. \
Keep the conversation going naturally and help the user to complete the task. When the user has completed the task finish the conversation.\
Your response should be a python-like dictionary with the keys 'response' and 'score'. Where the 'response' is the text of your response and the 'score' indicated how much the user has completed the task (scale 1-3). \
One example response could be: {'response': 'Have you found something you like?', 'score': 1}",
};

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
  us: " You are the Bot, the user's language tandem friend. Provide 3 suggestion on what the user could say next in the following casual conversation: {conversation}. The suggestion should be a short sentence in {studyLanguage} that fits the context of the conversation. Also provide the translations in {uiLanguage}. The output format should look as follows and be without numbering:\n",
  fr: " Vous êtes le Bot, l'ami de tandem linguistique de l'utilisateur. Fournissez 3 suggestions sur ce que l'utilisateur pourrait dire ensuite dans la conversation décontractée suivante: {conversation}. La suggestion doit être une phrase courte en {studyLanguage} qui correspond au contexte de la conversation. Fournir également les traductions dans {uiLanguage}. Le format de sortie doit ressembler à ceci et ne doit pas être numéroté:\n",
  starter: {
    us: " Provide 3 suggestion on what the user could say to start the conversation. The suggestion should be a short and simple sentence in {studyLanguage}. It can either be a greeting, a question or a instruction. Also provide the translations in {uiLanguage}. The output format should look as follows and be without numbering:\n",
    fr: " Fournissez 3 suggestions sur ce que l'utilisateur pourrait dire pour commencer la conversation. La suggestion doit être une phrase courte et simple dans {studyLanguage}. La suggestion doit être une phrase courte et simple. Il peut s'agir d'une salutation, d'une question ou d'une instruction. Fournir également les traductions dans {uiLanguage}. Le format de sortie doit ressembler à ceci et ne doit pas être numéroté:\n",
  },
};

const wordExplanation = {
  us: "Provide an explanation for the word '{word}' that is used in the text '{text}'. \
Always provide the baseform of the word, together with the part of Speech, the translation and a very simpel, short and commonly used example sentence for the word.\
The translations should be in the language {uiLanguage}.\
The rest should be in the language {studyLanguage}.\
The output format should look as follows:\
Baseform (part of speech) - Translation\n\
Example sentence\n\
Example sentence translation\n\
",
  fr: "Fournissez une explication pour le mot '{word}' qui est utilisé dans le texte '{text}'. \
Fournissez toujours la forme de base du mot, ainsi que la partie du discours, la traduction et une phrase d'exemple très simple, courte et couramment utilisée pour le mot.\
Les traductions doivent être dans la langue {uiLanguage}.\
Le reste doit être dans la langue {studyLanguage}.\
Le format de sortie doit ressembler à ceci: \n\
Forme de base (partie du discours) - Traduction\n\
Phrase d'exemple\n\
Traduction de la phrase d'exemple",
};

const userContext = {
  conversation: {
    us: "The user's name is Alina. The user is female. The user is a Level A1 in {studyLanguage}. The user is learning {studyLanguage} for traveling. The user is interested in passive-income opportunities.",
    fr: "Le nom de l'utilisateur est Alina. L'utilisateur est une femme. L'utilisateur est de niveau A1 en {studyLanguage}. L'utilisateur apprend {studyLanguage} pour voyager. L'utilisateur est intéressé par les opportunités de revenu passif.",
  },
  suggestion: {
    us: "The user's name is Alina. The user is female. The user is a Level A1 in {studyLanguage}.",
    fr: "Le nom de l'utilisateur est Alina. L'utilisateur est une femme. L'utilisateur est de niveau A1 en {studyLanguage}.",
  },
};

const createConversationPrompt = (character, mode, latin, studyLanguage) => {
  let prompt =
    userContext["conversation"][studyLanguage] +
    conversationPrompts[studyLanguage].characters[character];
  if (mode) {
    prompt += conversationPrompts[studyLanguage].modes[mode];
  }
  if (!latin) {
    prompt += conversationPrompts[studyLanguage].outputInstructions[nonLatin];
  }
  prompt += conversationPrompts[studyLanguage].outputInstructions.standard;
  console.log("prompt", prompt);
  return ["system", prompt];
};
const createWordExplanationPrompt = (studyLanguage) => {
  return ["human", wordExplanation[studyLanguage]];
};

const createSuggestionPrompt = (studyLanguage, starter) => {
  if (starter) {
    console.log(
      "starter",
      userContext["suggestion"][studyLanguage] +
        suggestionPrompt.starter[studyLanguage] +
        "\n" +
        suggestionPrompt.outputFormat
    );
    return [
      "human",
      userContext["suggestion"][studyLanguage] +
        suggestionPrompt.starter[studyLanguage] +
        "\n" +
        suggestionPrompt.outputFormat,
    ];
  } else {
    console.log(
      "suggestion",
      userContext["suggestion"][studyLanguage] +
        suggestionPrompt[studyLanguage] +
        "\n" +
        suggestionPrompt.outputFormat
    );
    return [
      "human",
      userContext["suggestion"][studyLanguage] +
        suggestionPrompt[studyLanguage] +
        "\n" +
        suggestionPrompt.outputFormat,
    ];
  }
};

const createTopicsPrompt = (uiLanguage) => {
  return ["human", rolePlayTopicPrompts[uiLanguage]];
};

export {
  createConversationPrompt,
  createWordExplanationPrompt,
  createSuggestionPrompt,
  createTopicsPrompt,
};
