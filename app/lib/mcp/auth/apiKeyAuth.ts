import { NextRequest, NextResponse } from 'next/server';

/**
 * API key validation middleware for MCP requests
 * @param req - The incoming Next.js request
 * @returns NextResponse with 401 error or passes through to next handler
 */
export function apiKeyAuth(req: NextRequest) {
  const clientKey = req.headers.get('x-api-key');
  
  if (!clientKey || clientKey !== process.env.API_KEY) {
    return NextResponse.json(
      { error: 'Unauthorized - Invalid API Key' },
      { status: 401 }
    );
  }
  
  // If auth passes, return null to continue to the next middleware/handler
  return null;
} 