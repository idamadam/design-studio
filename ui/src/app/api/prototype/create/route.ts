import { NextRequest } from 'next/server';
import { auth } from '@clerk/nextjs/server';

// Backend API URL - should be configurable via environment variables
const BACKEND_API_URL = process.env.BACKEND_API_URL || 'http://localhost:3001';

export async function POST(request: NextRequest) {
  // Check authentication
  const { userId } = await auth();
  
  if (!userId) {
    return new Response(
      JSON.stringify({ error: 'Authentication required' }),
      { 
        status: 401,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }

  const body = await request.json();
  const { idea } = body;

  if (!idea || typeof idea !== 'string' || idea.trim().length === 0) {
    return new Response(
      JSON.stringify({ error: 'Prototype idea is required' }),
      { 
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }

  try {
    // Proxy request to backend job system
    const backendResponse = await fetch(`${BACKEND_API_URL}/api/jobs/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type: 'prototype-create',
        params: {
          idea: idea.trim()
        }
      }),
    });

    if (!backendResponse.ok) {
      const errorText = await backendResponse.text();
      console.error('Backend API error:', backendResponse.status, errorText);
      
      return new Response(
        JSON.stringify({ 
          error: `Backend API error: ${backendResponse.status} ${backendResponse.statusText}`,
          details: errorText
        }),
        { 
          status: backendResponse.status,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    }

    // Stream the response from backend
    const stream = new ReadableStream({
      start(controller) {
        const reader = backendResponse.body?.getReader();
        if (!reader) {
          controller.close();
          return;
        }

        const pump = async () => {
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) {
                controller.close();
                break;
              }
              controller.enqueue(value);
            }
          } catch (error) {
            console.error('Stream error:', error);
            controller.error(error);
          }
        };

        pump();
      }
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });

  } catch (error) {
    console.error('Failed to create prototype job:', error);
    
    return new Response(
      JSON.stringify({ 
        error: 'Failed to communicate with backend',
        details: error instanceof Error ? error.message : String(error)
      }),
      { 
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }
}