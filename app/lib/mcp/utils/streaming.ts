/**
 * Utility functions for handling Server-Sent Events (SSE) streaming
 */

/**
 * Formats a message for SSE
 * @param id Event ID
 * @param event Event name
 * @param data Event data
 * @returns Formatted SSE message
 */
export function formatSSE(id: string, event: string, data: any): string {
  const message = [
    id ? `id: ${id}` : '',
    event ? `event: ${event}` : '',
    `data: ${JSON.stringify(data)}`,
    '\n'
  ].filter(Boolean).join('\n');
  
  return message;
}

/**
 * Creates SSE headers for a response
 * @returns Headers for SSE
 */
export function getSSEHeaders(): HeadersInit {
  return {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no' // Prevents proxy buffering
  };
}

/**
 * Encoder for text streams
 */
export const encoder = new TextEncoder(); 