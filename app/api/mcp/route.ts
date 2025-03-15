import { NextRequest, NextResponse } from 'next/server';
import { apiKeyAuth } from '@/app/lib/mcp/auth/apiKeyAuth';
import { 
  JsonRpcRequest,
  JsonRpcResponse, 
  JsonRpcErrorCode,
  createJsonRpcError,
  createJsonRpcResponse,
  parseJsonRpcRequest
} from '@/app/lib/mcp/utils/jsonrpc';
import { 
  formatSSE, 
  getSSEHeaders,
  encoder
} from '@/app/lib/mcp/utils/streaming';
import { 
  ContextItem,
  createWindowManager 
} from '@/app/lib/mcp/compression/contextOptimizer';

// Create the context window manager
const contextOptimizer = createWindowManager({
  maxTokenCapacity: process.env.CONTEXT_MAX_TOKENS ? 
    parseInt(process.env.CONTEXT_MAX_TOKENS, 10) : 128000,
  compressionStrategy: 'semantic-tree-pruning'
});

// Map of supported methods
const METHOD_HANDLERS: Record<string, (params: any, id: string | number | null) => Promise<any>> = {
  // Method to initialize the MCP session
  'initialize': async (params, id) => {
    return {
      version: '1.0.0',
      capabilities: {
        contextCompression: true,
        streaming: true,
        tokenCounting: true
      }
    };
  },
  
  // Method to optimize context
  'optimizeContext': async (params, id) => {
    if (!params || !Array.isArray(params.items)) {
      throw createJsonRpcError(
        id, 
        JsonRpcErrorCode.INVALID_PARAMS, 
        'Invalid params: items array is required'
      );
    }
    
    // Convert params to ContextItems
    const contextItems: ContextItem[] = params.items.map((item: any, index: number) => ({
      id: item.id || `item-${index}`,
      content: item.content,
      type: item.type || 'code',
      priority: item.priority || 5,
      tokens: item.tokens
    }));
    
    // Add items to context optimizer
    await contextOptimizer.addToContext(contextItems);
    
    // Return optimized context
    return {
      items: contextOptimizer.getOptimizedContext(),
      tokenCount: contextOptimizer.getCurrentTokenCount()
    };
  },
  
  // Method to get current status
  'getStatus': async (params, id) => {
    return {
      status: 'ready',
      tokenCount: contextOptimizer.getCurrentTokenCount(),
      maxTokenCapacity: process.env.CONTEXT_MAX_TOKENS || 128000
    };
  }
};

/**
 * POST handler for MCP API requests
 */
export async function POST(req: NextRequest) {
  // Check authentication
  const authResult = apiKeyAuth(req);
  if (authResult) {
    return authResult;
  }
  
  try {
    const body = await req.json();
    const parsedRequest = parseJsonRpcRequest(body);
    
    // If parsing returned an error response, return it
    if ('error' in parsedRequest) {
      return NextResponse.json(parsedRequest);
    }
    
    const { method, params, id } = parsedRequest as JsonRpcRequest;
    
    // Check if method exists
    if (!METHOD_HANDLERS[method]) {
      return NextResponse.json(
        createJsonRpcError(
          id || null, 
          JsonRpcErrorCode.METHOD_NOT_FOUND, 
          `Method not found: ${method}`
        )
      );
    }
    
    try {
      // Handle the method
      const result = await METHOD_HANDLERS[method](params, id || null);
      
      // Return the result
      return NextResponse.json(
        createJsonRpcResponse(id || null, result)
      );
    } catch (error) {
      // If the error is already a JSON-RPC error, return it
      if (error && typeof error === 'object' && 'error' in error) {
        return NextResponse.json(error);
      }
      
      // Otherwise, create a general error
      return NextResponse.json(
        createJsonRpcError(
          id || null,
          JsonRpcErrorCode.INTERNAL_ERROR,
          'Internal error',
          error instanceof Error ? error.message : String(error)
        )
      );
    }
  } catch (error) {
    // Handle global errors
    return NextResponse.json(
      createJsonRpcError(
        null,
        JsonRpcErrorCode.PARSE_ERROR,
        'Parse error',
        error instanceof Error ? error.message : String(error)
      ),
      { status: 400 }
    );
  }
}

/**
 * GET handler for SSE streaming initialization
 */
export async function GET(req: NextRequest) {
  // Check authentication
  const authResult = apiKeyAuth(req);
  if (authResult) {
    return authResult;
  }
  
  // Create a ReadableStream for SSE
  const stream = new ReadableStream({
    start(controller) {
      // Send initial connection message
      const message = formatSSE('1', 'connected', { status: 'ok' });
      controller.enqueue(encoder.encode(message));
    }
  });
  
  // Return streaming response
  return new NextResponse(stream, {
    headers: getSSEHeaders()
  });
} 