import { NextRequest, NextResponse } from 'next/server';

// Backend API URL - should be configurable via environment variables
const BACKEND_API_URL = process.env.BACKEND_API_URL || 'http://localhost:3001';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    console.log('\n🔄 Processing feedback request');
    console.log('📥 Request body:', body);
    
    const { conceptId, version = 'v1', feedback, createIteration = false } = body;
    
    // Validate required fields
    if (!conceptId || !feedback) {
      return NextResponse.json({
        success: false,
        error: 'conceptId (prototypeId) and feedback are required'
      }, { status: 400 });
    }
    
    console.log(`🎯 ${createIteration ? 'Creating new iteration' : 'Modifying current prototype'} for ${conceptId}/${version}`);
    
    // Create job request for backend
    const jobRequest = {
      type: 'prototype-iterate' as const,
      params: {
        prototypeId: conceptId,
        version,
        feedback: feedback.trim(),
        createIteration
      }
    };
    
    // Send request to backend job system
    const backendResponse = await fetch(`${BACKEND_API_URL}/api/jobs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(jobRequest),
    });
    
    if (!backendResponse.ok) {
      const errorText = await backendResponse.text();
      console.error('Backend API error:', backendResponse.status, errorText);
      
      return NextResponse.json({
        success: false,
        error: `Backend API error: ${backendResponse.status} ${backendResponse.statusText}`,
        details: errorText
      }, { status: backendResponse.status });
    }
    
    const result = await backendResponse.json();
    
    return NextResponse.json({
      success: true,
      message: `${createIteration ? 'Iteration job created' : 'Prototype modification job created'}`,
      jobId: result.job?.id,
      job: result.job,
      iterationCreated: createIteration
    });
    
  } catch (error) {
    console.error('❌ Error processing feedback request:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      details: 'Failed to communicate with backend job system'
    }, { status: 500 });
  }
}