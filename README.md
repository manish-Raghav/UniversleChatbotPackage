# Universal AI Chatbot SDK

A reusable Node.js backend SDK for building AI-powered chatbots with Gemini, Pinecone and MongoDB.

## Features

- Gemini-powered AI responses.
- Retrieval-Augmented Generation (RAG) using Pinecone.
- MongoDB session and conversation history management.
- Document processing and knowledge-base management.
- Supported document formats: PDF, TXT, DOCX and DOC.
- Hindi and English language support.
- Configurable lead capture with custom fields.
- Streaming chatbot responses.
- Category-based document retrieval.
- Express.js integration.
- File upload validation and temporary file cleanup.
- Configurable RAG relevance settings.

## Requirements

- Node.js 20 or later.
- MongoDB database.
- Google Gemini API key.
- Pinecone API key and index.

## Installation

Install the SDK in your Node.js project:

```bash
npm install universal-ai-chatbot-sdk
```

Install the required application integration dependencies:

```bash
npm install express multer
```

## Configuration

The SDK requires your own API credentials and database connection.

```javascript
const chatbot = createChatbot({
  geminiApiKey: process.env.GEMINI_API_KEY,
  pineconeApiKey: process.env.PINECONE_API_KEY,
  pineconeIndex: process.env.PINECONE_INDEX_NAME,
  namespace: process.env.PINECONE_NAMESPACE,
  mongodbUri: process.env.MONGODB_URL
});
```

### Environment variables

Create a `.env` file in your application:

```env
GEMINI_API_KEY=your_gemini_api_key
GEMINI_CHAT_MODEL=gemini-3.1-flash-lite

PINECONE_API_KEY=your_pinecone_api_key
PINECONE_INDEX_NAME=your_pinecone_index
PINECONE_NAMESPACE=your_namespace

MONGODB_URL=your_mongodb_connection_string
```

Keep your credentials private. Never commit your `.env` file to a public repository.

## Basic Usage

Import and initialize the chatbot:

```javascript
import { createChatbot } from "universal-ai-chatbot-sdk";
import dotenv from "dotenv";

dotenv.config();

const chatbot = createChatbot({
  geminiApiKey: process.env.GEMINI_API_KEY,
  pineconeApiKey: process.env.PINECONE_API_KEY,
  pineconeIndex: process.env.PINECONE_INDEX_NAME,
  namespace: process.env.PINECONE_NAMESPACE,
  mongodbUri: process.env.MONGODB_URL
});

await chatbot.initializeDatabase();

const response = await chatbot.ask({
  question: "What services do you provide?",
  sessionId: "session-001",
  language: "en"
});

console.log(response);
```

## Document Management

The SDK provides methods for managing documents in your chatbot knowledge base.

### Process a document

```javascript
const result = await chatbot.processDocument({
  filePath: "./documents/company.pdf",
  documentId: "company-document-001",
  category: "company"
});
```

### List documents

```javascript
const documents = await chatbot.listDocuments({
  category: "company",
  page: 1,
  limit: 10
});
```

### Search documents

```javascript
const results = await chatbot.searchDocuments({
  query: "Company services",
  category: "company"
});
```

### Retrieve relevant documents

```javascript
const documents = await chatbot.retrieveDocuments({
  query: "Company services",
  category: "company"
});
```

### Reindex a document

```javascript
const result = await chatbot.reindexDocument({
  documentId: "company-document-001"
});
```

### Delete a document

```javascript
const result = await chatbot.deleteDocument({
  documentId: "company-document-001"
});
```

## Streaming Responses

The SDK supports streaming chatbot responses.

```javascript
for await (const event of chatbot.askStream({
  question: "Tell me about your services",
  sessionId: "session-001",
  language: "en"
})) {
  console.log(event);
}
```

## Lead Capture

The SDK supports lead capture with configurable fields and validation.

Available lead-related methods:

- `startLeadCapture()`
- `submitLeadAnswer()`
- `getLead()`

Example:

```javascript
const result = await chatbot.startLeadCapture({
  sessionId: "session-001"
});

console.log(result);
```

The lead capture service supports standard and custom field definitions, including text, email, phone, number and select fields.

## Session Management

The SDK supports session creation, retrieval and deletion.

Available methods:

- `getSession()`
- `deleteSession()`

Example:

```javascript
const session = await chatbot.getSession({
  sessionId: "session-001"
});

console.log(session);
```

## Language Support

The chatbot supports English and Hindi.

```javascript
const response = await chatbot.ask({
  question: "मुझे आपकी सेवाओं के बारे में बताएं",
  sessionId: "session-001",
  language: "hi"
});
```

## Express Integration

The SDK provides Express integration through its integration module.

The Express router supports chatbot messages, lead operations, session management and document uploads.

Refer to the SDK's exported integration API for the exact import path and setup.

## RAG Configuration

You can customize retrieval and response-generation settings:

```javascript
const chatbot = createChatbot({
  geminiApiKey: process.env.GEMINI_API_KEY,
  pineconeApiKey: process.env.PINECONE_API_KEY,
  pineconeIndex: process.env.PINECONE_INDEX_NAME,
  mongodbUri: process.env.MONGODB_URL,

  rag: {
    topK: 5,
    maxTopK: 10,
    minRelevanceScore: 0.28,
    borderlineScore: 0.22,
    maxContextChunks: 3,
    maxHistoryMessages: 4,
    maxOutputTokens: 400,
    temperature: 0.3
  }
});
```

## Error Handling

Always handle errors when using the SDK:

```javascript
try {
  const response = await chatbot.ask({
    question: "Hello",
    sessionId: "session-001"
  });

  console.log(response);
} catch (error) {
  console.error("Chatbot request failed:", error.message);
}
```

## Security

- Store API keys in environment variables.
- Never expose database credentials to frontend applications.
- Protect Express API routes using your application's authentication middleware.
- Validate uploaded documents.
- Configure suitable upload-size limits.
- Use HTTPS in production.
- Keep dependencies updated.

## Disconnect

Close the chatbot database connection when your application shuts down:

```javascript
await chatbot.disconnect();
```

## Technologies

- Node.js
- JavaScript ES Modules
- Google Gemini
- Pinecone
- MongoDB
- Mongoose
- Express.js

## License

MIT
