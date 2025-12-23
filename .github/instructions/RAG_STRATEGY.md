# RAG Strategy & Implementation Guide

This document outlines the strategy, learning resources, and technical plan for implementing Retrieval-Augmented Generation (RAG) in the Athena Dashboard.

## 1. Learning Path: Zero to Hero

### Core Concepts
*   **LLMs (Large Language Models)**: Stateless AI models (like GPT-4) that predict the next word. They have no memory of your specific data unless you provide it in the prompt.
*   **RAG (Retrieval-Augmented Generation)**: A technique to "give memory" to an LLM.
    1.  **Retrieve**: Find relevant data (e.g., error logs) from your database/files.
    2.  **Augment**: Paste that data into the prompt sent to the LLM.
    3.  **Generate**: The LLM answers using that specific data.
*   **Embeddings**: The "magic" behind retrieval. An embedding model converts text into a list of numbers (vector).
    *   "Dog" -> `[0.1, 0.2, ...]`
    *   "Puppy" -> `[0.11, 0.21, ...]` (Mathematically close)
    *   "Car" -> `[0.9, -0.5, ...]` (Far away)
*   **Vector Database**: A database optimized to store and search these vectors.

### Recommended Resources
*   [Microsoft: What is RAG?](https://learn.microsoft.com/en-us/azure/search/retrieval-augmented-generation-overview)
*   [OpenAI: Embeddings Guide](https://platform.openai.com/docs/guides/embeddings)
*   [LangChain Concepts](https://python.langchain.com/docs/get_started/introduction) (Good for understanding the flow, even if you don't use the library)

---

## 2. Azure Architecture & Deployment Options

### Model Selection
| Component | Recommendation | Reason |
| :--- | :--- | :--- |
| **Chat Model** | **GPT-4o-mini** | Best balance of speed, cost, and intelligence for RAG. Significantly cheaper than GPT-4. |
| **Embeddings** | **text-embedding-3-small** | Industry standard, very low cost, high performance. |

### Deployment Strategy (Cost vs. Scale)

#### Option A: Client-Side / In-Memory (Recommended Starting Point)
*   **How it works**: The browser (or Node.js server) fetches report data, generates embeddings on the fly (or caches them), and performs vector search in memory.
*   **Cost**: **$0** for infrastructure (only pay for OpenAI API usage).
*   **Pros**: Easiest to implement, no new infrastructure to manage, perfect for "session-based" analysis.
*   **Cons**: Data doesn't persist across restarts (unless saved to file), limited scalability (can't search millions of docs).

#### Option B: Azure Cosmos DB for MongoDB vCore
*   **How it works**: Store report data and vectors in Cosmos DB. Use its native vector search capabilities.
*   **Cost**: Free tier available, then scales with usage.
*   **Pros**: Persistent storage, scalable, keeps data in one place.
*   **Cons**: Requires setting up and managing a database.

#### Option C: Azure AI Search
*   **How it works**: A dedicated search service that handles chunking, indexing, and hybrid search (keyword + vector).
*   **Cost**: Starts at ~$75/month (Basic tier).
*   **Pros**: Enterprise-grade, handles massive scale, "set and forget" ingestion.
*   **Cons**: Expensive for small projects.

---

## 3. Technical Implementation Plan (Phase 1: Client-Side RAG)

We will start with **Option A** to keep costs low and iterate quickly.

### Step 1: New Service `RAGService`
Create `src/services/ai/ragService.ts` to handle the RAG pipeline.

```typescript
interface DocumentChunk {
  id: string;
  text: string;
  metadata: any;
  embedding?: number[];
}

class RAGService {
  private chunks: DocumentChunk[] = [];

  // 1. Ingest Data
  async ingestReports(reports: any[]) {
    // Split reports into small, meaningful chunks (e.g., per error, per test step)
    // Call generateEmbeddings for each chunk
    // Store in this.chunks
  }

  // 2. Generate Embeddings
  async generateEmbeddings(texts: string[]) {
    // Call OpenAI API via AIService
  }

  // 3. Retrieve
  async retrieve(query: string, limit: number = 5) {
    const queryEmbedding = await this.generateEmbeddings([query]);
    // Calculate Cosine Similarity between queryEmbedding and all chunk embeddings
    // Return top 'limit' chunks
  }
}
```

### Step 2: Integrate with `ContextEnrichmentService`
Modify `src/services/ai/contextEnrichmentService.ts` to use `RAGService`.

*   **Current Flow**: Fetches a high-level summary of *all* tests.
*   **New Flow**:
    1.  User asks: "Why did the Payment Test fail?"
    2.  `RAGService.retrieve("Payment Test failure error")` returns specific error logs and stack traces for that test.
    3.  System Prompt includes: "Here are the specific error logs relevant to the user's question: [ ... ]"

### Step 3: Verify
1.  **Automated**: Write a script `verify_rag.ts` to ingest mock data and assert that the correct chunk is retrieved for a specific query.
2.  **Manual**: Ask the AI specific questions about test failures and verify it quotes the actual error message.

---

## 4. Future Roadmap (Scaling to Azure)

When the dataset grows too large for memory:
1.  **Provision Azure Cosmos DB for MongoDB vCore**.
2.  Update `RAGService` to write chunks/vectors to Cosmos DB instead of an in-memory array.
3.  Update `retrieve` to use Cosmos DB's vector search query.
