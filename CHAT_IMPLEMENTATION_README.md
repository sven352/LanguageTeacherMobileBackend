# Chat Implementation - Backend Documentation

## Overview

The backend chat implementation provides a real-time, AI-powered language learning chat system using Socket.IO for bidirectional communication. It integrates OpenAI's GPT-4, Azure Speech Services, and Azure Translation Services to deliver an interactive language learning experience with features like conversation practice, roleplay scenarios, vocabulary assistance, and audio transcription.

## Architecture

### Core Components

```
backend/
├── app/
│   ├── sockets/
│   │   └── chatSocketHandler.js      # Main socket event handler
│   ├── services/
│   │   ├── botService.js             # AI conversation orchestration
│   │   ├── transcriptionService.js   # Audio to text (Whisper API)
│   │   ├── translationService.js     # Text translation (Azure)
│   │   └── speechService.js          # Text to speech (Azure TTS)
│   ├── models/
│   │   └── messageModel.js           # MongoDB message schemas
│   ├── api/
│   │   ├── routes/
│   │   │   └── chatRoutes.js         # REST API routes
│   │   └── controllers/
│   │       └── chatController.js     # HTTP endpoint handlers
│   └── data/
│       └── prompts.js                # AI prompt templates
```

## Socket.IO Implementation

### Connection Setup

The Socket.IO server is initialized in `app.js`:

```javascript
const io = new Server(server, {
  connectionStateRecovery: {},
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

io.on("connection", (socket) => {
  socket.botService = new BotService();
  chatSocketHandler(socket);
});
```

Each connected socket:
- Gets a unique `BotService` instance for isolated conversation state
- Uses JWT token verification via `verifyTokenSocket` middleware
- Has access to user-specific data: `socket.decoded` (user info), `socket.uiLanguage`, `socket.studyLanguage`

## Core Features & Socket Events

### 1. Session Management

#### `connect`
- **Trigger**: Automatic on connection
- **Action**: Initializes `BotService` for the socket
- **State**: Creates fresh conversation context

#### `startSession`
- **Payload**: `{ roleplayActive: boolean }`
- **Action**: 
  - Initializes bot service with user's UI and study languages
  - Sets username from JWT token
  - Resets conversation history
  - Optionally activates roleplay mode
- **Purpose**: Start or restart a chat session

#### `resetChatHistory`
- **Payload**: None
- **Action**: Clears conversation history while maintaining session
- **Emits**: `chatHistoryReset`, optionally `tasksReset` (in roleplay mode)

### 2. Message Handling

#### `textMessage`
- **Payload**: `{ text: string, messageId: ObjectId }`
- **Flow**:
  1. Receives user's text message
  2. Passes to `botService.conversation()` for AI response
  3. Saves message to MongoDB (Message model)
  4. AI response sent via `message` event
- **Storage**: Saves to `user_messages` collection

#### `audioMessage`
- **Payload**: `{ messageId, audioData, exerciseId?, getTranscription?, fileExtension?, language?, prompt? }`
- **Flow**:
  1. Receives audio buffer from client
  2. Transcribes using OpenAI Whisper API
  3. Emits transcribed text back via `message` event
  4. If `getTranscription=false`, continues with bot conversation
  5. Saves both text and audio messages to MongoDB
- **Storage**: 
  - Text saved to `user_messages` collection
  - Audio saved to `user_audio` collection with binary buffer
- **Special Features**:
  - Language hints for improved accuracy
  - Prompt hints for vocabulary recognition
  - Exercise-specific transcription (doesn't trigger bot response)

**Message Event Format** (Emitted to client):
```javascript
{
  messageId: string,
  sender: "user" | "bot" | "system",
  text: string,
  blobUrl?: string,              // Base64 audio data
  arrayBuffer?: string,          // Base64 audio for bot responses
  exerciseId?: string            // For routing to exercise components
}
```

### 3. AI Conversation Features

#### Bot Response Flow
1. User message received
2. `BotService.conversation()` processes with:
   - Conversation history (using LangChain memory)
   - User context (study language, UI language, level)
   - Roleplay context (if active)
3. GPT-4 generates response (streaming)
4. Azure Speech Service synthesizes audio
5. Response emitted with text + audio

#### `explainWord`
- **Payload**: `{ message: string, word: string, messageId: ObjectId }`
- **Action**: AI explains a specific word from a message
- **Emits**: `wordExplained` with detailed explanation
- **Response includes**: Base form, part of speech, translation, usage examples

#### `giveSuggestion`
- **Payload**: None
- **Action**: Generates conversation suggestions based on context
- **Use cases**:
  - Starter suggestions (empty history)
  - Contextual suggestions (based on conversation)
  - Roleplay task suggestions
- **Emits**: `suggestions` with formatted suggestion text

#### `translateMessage`
- **Payload**: `{ text: string, messageId: ObjectId }`
- **Action**: Translates message to user's UI language using Azure Translation
- **Emits**: `translated` with translated text

### 4. Roleplay Mode

Roleplay mode provides structured conversation scenarios with tasks to complete.

#### `createTopics`
- **Payload**: `{ category: string }`
- **Action**: AI generates topic list for category
- **Emits**: `topicsCreated` with topic array

#### `getRoleplayTasks`
- **Payload**: `{ category, topic, subtopic }`
- **Flow**:
  1. AI generates task list for scenario
  2. Initializes roleplay state in BotService:
     - `active`: true
     - `tasks`: Full task list
     - `currentTask`: First task
     - `remainingTasks`: Tasks to complete
     - `intro`: Scenario description
     - `category`, `topic`, `subtopic`: Context
- **Emits**: `roleplayTasksCreated` with tasks and intro

#### Roleplay Task Completion
- **Automatic Detection**: After each message in roleplay mode
- **Process**: AI evaluates if current task is completed
- **On Completion**: 
  - Emits `roleplayTaskCompleted` with completed task
  - Advances to next task automatically

### 5. Vocabulary & Audio

#### `vocabularyAudio`
- **Payload**: `{ vocAudioID: string, audioData: Buffer }`
- **Action**: Transcribes vocabulary pronunciation attempts
- **Emits**: `message` with transcription
- **Use case**: Practice pronunciation

#### `requestVocabulary`
- **Payload**: None
- **Action**: Fetches user's vocabulary from database
- **Emits**: `vocabulary` with vocabulary list

## Services

### BotService (`services/botService.js`)

Central AI orchestration service using LangChain and OpenAI.

**Key Features:**
- GPT-4o model with temperature 0.5
- Conversation memory using `BufferMemory`
- Chat history tracking (array and string formats)
- Multi-mode support: grammar correction, roleplay
- Streaming responses

**Main Methods:**
- `conversation(userMessage, socket)`: Main conversation handler
- `explainWord(message, word)`: Word explanation
- `generateSuggestions()`: Context-aware suggestions
- `generateTopics(category)`: Topic generation for categories
- `generateRoleplayTasks(category, topic, subtopic)`: Roleplay scenario creation
- `checkRoleplayTaskCompletion()`: AI-based task completion detection
- `resetHistory()`: Clear conversation memory

**Configuration:**
```javascript
{
  uiLanguage: string,        // User's native language
  studyLanguage: string,     // Language being learned
  userName: string,          // User's name
  character: "teacher",      // Bot personality
  mode: "grammarCorrection", // Conversation mode
  level: "A0-C1",           // CEFR level
  roleplay: {               // Roleplay state
    active: boolean,
    category: string,
    topic: string,
    subtopic: string,
    tasks: string,
    currentTask: string,
    remainingTasks: array,
    intro: string
  }
}
```

### TranscriptionService (`services/transcriptionService.js`)

Audio transcription using OpenAI Whisper API.

**Features:**
- Multiple audio format support (.m4a, .wav, etc.)
- Language hints for improved accuracy
- Prompt hints for vocabulary recognition
- Temporary file handling

**Method:**
```javascript
transcribe(arrayBuffer, fileExtension = '.m4a', language = null, prompt = null)
```

### TranslationService (`services/translationService.js`)

Text translation using Azure Cognitive Services Translation API.

**Features:**
- Multi-language support
- Fast translation
- Unique trace IDs per request

**Method:**
```javascript
translate(text, targetLanguage)
```

### SpeechService (`services/speechService.js`)

Text-to-speech using Azure Cognitive Services Speech SDK.

**Features:**
- Native voice support per language
- High-quality neural voices
- Audio buffer output

**Method:**
```javascript
synthesizeSpeech(text)
```

**Voice Configuration** (in `config.js`):
```javascript
AZURE_SPEECH_VOICE: {
  de: "de-DE-KatjaNeural",
  us: "en-US-JennyNeural",
  fr: "fr-FR-DeniseNeural",
  es: "es-ES-ElviraNeural",
  it: "it-IT-IsabellaNeural"
  // ...
}
```

## Data Models

### Message Model (`models/messageModel.js`)

**TextMessage Schema:**
```javascript
{
  user_Id: ObjectId,
  username: String,
  chatId: String,           // Socket ID
  messageId: ObjectId,      // Unique message identifier
  timestamp: Date,
  text: String,
  role: String,            // "user" or "bot"
  language: String
}
```

**AudioMessage Schema:**
```javascript
{
  user_Id: ObjectId,
  username: String,
  chatId: String,
  messageId: ObjectId,
  timestamp: Date,
  text: String,            // Transcription
  role: String,
  language: String,
  audioData: Buffer        // Binary audio data
}
```

**Collections:**
- `user_messages`: Text messages
- `user_audio`: Audio messages with binary data

## REST API Endpoints

### `GET /api/chat/reset`
- **Authentication**: Required (JWT)
- **Action**: Reset conversation (placeholder)
- **Response**: `{ response: "Conversation reset" }`

## Error Handling

### Error Events
All socket events emit standardized errors:

```javascript
socket.emit("error", { 
  message: "Error description" 
});
```

### Retry Logic
- **Word Explanation**: 2 retry attempts
- **Suggestions**: 2 retry attempts
- **Roleplay Tasks**: 3 retry attempts

### Common Error Scenarios
- Transcription failures → System message to user
- Missing audio data → Error message
- Database failures → Error event emission
- AI API failures → Retry with fallback

## Configuration Requirements

### Environment Variables

```bash
# OpenAI
OPEN_AI_KEY=sk-...

# Azure Speech Services
AZURE_SPEECH_API_KEY=...
AZURE_SPEECH_REGION=...

# Azure Translation Services
AZURE_TRANSLATION_ENDPOINT=https://api.cognitive.microsofttranslator.com
AZURE_TRANSLATION_API_KEY=...
AZURE_RESOURCE_REGION=...
```

### Dependencies

**Core:**
- `socket.io`: Real-time bidirectional communication
- `openai`: GPT-4 and Whisper API access
- `@langchain/openai`: LangChain integration for conversations
- `@langchain/core`: LangChain core utilities
- `microsoft-cognitiveservices-speech-sdk`: Azure Speech SDK

**Supporting:**
- `axios`: HTTP requests for Azure services
- `uuid`: Unique request identifiers
- `mongoose`: MongoDB ODM

## Usage Flow Example

### Simple Text Conversation

```
1. Client connects → Socket connection established
2. Client emits "startSession" → Bot initialized
3. Client emits "textMessage" → 
   - Message saved to DB
   - Bot processes with AI
   - Bot emits "message" with response + audio
4. Client emits "translateMessage" →
   - Bot emits "translated" with translation
```

### Audio Conversation

```
1. Client emits "audioMessage" with audio buffer →
   - Transcription via Whisper
   - Bot emits "message" with transcript
   - Message saved to DB (text + audio)
   - Bot processes conversation
   - Bot emits "message" with AI response + audio
```

### Roleplay Session

```
1. Client emits "getRoleplayTasks" →
   - AI generates tasks
   - Bot emits "roleplayTasksCreated"
   - Roleplay mode activated
2. User converses via text/audio
3. After each message, bot checks task completion
4. On completion, bot emits "roleplayTaskCompleted"
5. Automatically advances to next task
6. Repeat until all tasks complete
```

## Performance Considerations

### User Isolation
- Each socket gets independent `BotService` instance
- Conversation history isolated per socket
- Prevents data leakage between users
- **TODO**: Verify complete isolation in socket handlers

### Memory Management
- Conversation history grows with usage
- History cleared on `resetChatHistory` or `startSession`
- No automatic history pruning (consider implementing limits)

### Audio Processing
- Audio transcription: ~1-3 seconds
- Speech synthesis: ~1-2 seconds
- Total latency: 2-5 seconds for audio round trip

### Database
- Message persistence for history/analytics
- Audio stored as Buffer (large data)
- Consider cleanup policies for old messages

## Security

### Authentication
- JWT token verification on socket connection via `verifyTokenSocket` middleware
- Token contains: `_id`, `username`, `email`, `role`
- User context extracted from token for all operations

### Authorization
- User ID from JWT used for database operations
- Messages tied to authenticated user
- Socket-level isolation per user

### Data Privacy
- Message history stored per user
- Audio data stored separately
- Consider encryption for sensitive data
- CORS configured for client origins

## Future Enhancements

1. **Conversation History Management**
   - Implement history pruning
   - Add pagination for long conversations
   - Export conversation feature

2. **Advanced Roleplay**
   - Multi-turn task dependencies
   - Difficulty levels
   - Performance scoring

3. **Voice Features**
   - Real-time voice streaming
   - Voice emotion analysis
   - Pronunciation scoring

4. **Analytics**
   - Conversation quality metrics
   - User engagement tracking
   - Learning progress indicators

5. **Scalability**
   - Connection state recovery improvements
   - Redis adapter for multi-server Socket.IO
   - Message queue for AI processing

## Troubleshooting

### Common Issues

**Socket not connecting:**
- Check CORS configuration
- Verify JWT token validity
- Check network/firewall

**Audio transcription fails:**
- Verify audio format compatibility
- Check Whisper API key
- Ensure buffer is valid

**Bot not responding:**
- Check OpenAI API key and quotas
- Verify BotService initialization
- Check conversation history state

**Speech synthesis fails:**
- Verify Azure Speech credentials
- Check voice availability for language
- Ensure study language is configured

## Related Documentation

- `SRS_IMPLEMENTATION.md`: Spaced Repetition System
- `ASSIGNMENT_STATS_GUIDE.md`: Assignment statistics
- `EXERCISE_SCORING_IMPLEMENTATION.md`: Exercise evaluation
- `STATUS_AND_LEVELS_GUIDE.md`: CEFR levels and status

## Code Locations

- **Main Handler**: `backend/app/sockets/chatSocketHandler.js`
- **Bot Service**: `backend/app/services/botService.js`
- **Models**: `backend/app/models/messageModel.js`
- **Routes**: `backend/app/api/routes/chatRoutes.js`
- **Server Setup**: `backend/app/app.js`
