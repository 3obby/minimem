# MiniMem: AI Copilot Context Compression Middleware

MiniMem is a privately-hosted middleware solution that intercepts the context from AI codegen copilots and applies a consistent memory compression to prevent context window overload. This implementation follows the Model Context Protocol (MCP) specification.

## Features

- 🔄 **MCP Protocol Compliance**: Implements the JSON-RPC 2.0 based MCP protocol
- 🧠 **Smart Context Compression**: Uses OpenAI to intelligently compress and prioritize context
- 🔐 **API Key Authentication**: Secure middleware access with API key verification
- 📊 **Context Window Optimization**: Reduces context size by 40-60% while maintaining semantic integrity
- 🌊 **Streaming Support**: Real-time communication through Server-Sent Events (SSE)

## Architecture

MiniMem consists of several core components:

1. **MCP Protocol Layer**: Implements the JSON-RPC 2.0 specification for MCP
2. **Context Compression Engine**: Intelligently compresses context using semantic tree pruning and differential compression
3. **Authentication Middleware**: Validates API keys for secure access
4. **Streaming Response Handler**: Enables real-time communication using SSE

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- Vercel account (for deployment)
- OpenAI API key

### Installation

1. Clone the repository
2. Install dependencies:

```bash
npm install
```

3. Set up environment variables (create a `.env.local` file):

```
API_KEY=your_api_key
OPENAI_API_KEY=your_openai_api_key
CONTEXT_MAX_TOKENS=128000
COMPRESSION_LEVEL=6
```

### Development

Run the development server:

```bash
npm run dev
```

The MCP API will be available at `http://localhost:3000/api/mcp`.

### Deployment

Deploy to Vercel:

```bash
vercel
```

## API Usage

### Authentication

All requests require an API key passed in the `x-api-key` header.

### Endpoints

- `POST /api/mcp` - Main JSON-RPC endpoint for MCP requests
- `GET /api/mcp` - SSE streaming endpoint for real-time communication

### Methods

MiniMem supports the following MCP methods:

- `initialize` - Initialize an MCP session
- `optimizeContext` - Optimize and compress context items
- `getStatus` - Get current status information

### Example Request

```json
{
  "jsonrpc": "2.0",
  "method": "optimizeContext",
  "params": {
    "items": [
      {
        "id": "code-1",
        "content": "function hello() { console.log('Hello world!'); }",
        "type": "code",
        "priority": 8
      }
    ]
  },
  "id": 1
}
```

## Performance Considerations

MiniMem maintains a latency budget under 500ms for real-time interactions:

- Authentication: 50ms
- Context Analysis: 200ms
- Compression: 150ms
- Network Overhead: 100ms

## License

This project is licensed under the MIT License.

## Acknowledgements

- OpenAI for providing the API for intelligent context compression
- Vercel for hosting and deployment infrastructure
