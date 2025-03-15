/**
 * Utility functions for handling JSON-RPC 2.0 protocol
 */

/**
 * JSON-RPC 2.0 request interface
 */
export interface JsonRpcRequest {
  jsonrpc: string;
  method: string;
  params?: any;
  id?: string | number | null;
}

/**
 * JSON-RPC 2.0 response interface
 */
export interface JsonRpcResponse {
  jsonrpc: string;
  result?: any;
  error?: JsonRpcError;
  id: string | number | null;
}

/**
 * JSON-RPC 2.0 error interface
 */
export interface JsonRpcError {
  code: number;
  message: string;
  data?: any;
}

/**
 * JSON-RPC 2.0 error codes
 */
export enum JsonRpcErrorCode {
  PARSE_ERROR = -32700,
  INVALID_REQUEST = -32600,
  METHOD_NOT_FOUND = -32601,
  INVALID_PARAMS = -32602,
  INTERNAL_ERROR = -32603,
  SERVER_ERROR = -32000
}

/**
 * Creates a JSON-RPC 2.0 response
 * @param id Request ID
 * @param result Response result
 * @returns JSON-RPC response object
 */
export function createJsonRpcResponse(id: string | number | null, result: any): JsonRpcResponse {
  return {
    jsonrpc: '2.0',
    result,
    id
  };
}

/**
 * Creates a JSON-RPC 2.0 error response
 * @param id Request ID
 * @param code Error code
 * @param message Error message
 * @param data Additional error data
 * @returns JSON-RPC error response object
 */
export function createJsonRpcError(
  id: string | number | null,
  code: number,
  message: string,
  data?: any
): JsonRpcResponse {
  return {
    jsonrpc: '2.0',
    error: {
      code,
      message,
      data
    },
    id
  };
}

/**
 * Validates if a request is a valid JSON-RPC 2.0 request
 * @param req Request object to validate
 * @returns True if valid, false otherwise
 */
export function isValidJsonRpcRequest(req: any): req is JsonRpcRequest {
  return (
    req &&
    typeof req === 'object' &&
    req.jsonrpc === '2.0' &&
    typeof req.method === 'string' &&
    (req.id === undefined || 
     req.id === null || 
     typeof req.id === 'string' || 
     typeof req.id === 'number')
  );
}

/**
 * Parses and validates a JSON-RPC 2.0 request
 * @param body Request body
 * @returns Parsed request or error response
 */
export function parseJsonRpcRequest(body: any): JsonRpcRequest | JsonRpcResponse {
  try {
    if (!isValidJsonRpcRequest(body)) {
      return createJsonRpcError(
        body?.id || null,
        JsonRpcErrorCode.INVALID_REQUEST,
        'Invalid JSON-RPC 2.0 request'
      );
    }
    
    return body as JsonRpcRequest;
  } catch (error) {
    return createJsonRpcError(
      null,
      JsonRpcErrorCode.PARSE_ERROR,
      'Parse error',
      error
    );
  }
} 