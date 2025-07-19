import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'child_process';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    console.log('\n🔄 Processing feedback request');
    console.log('📥 Request body:', body);
    
    const { conceptId = 'ai-human-support', version = 'v5', feedback = 'test feedback', createIteration = false } = body;
    
    // Determine the prompt based on whether we want to create a new iteration
    const prompt = createIteration 
      ? `/iteration "${conceptId}/${version} ${feedback}"`  // Creates new iteration
      : `"${conceptId}/${version} ${feedback}"`;           // Modifies current prototype
    
    console.log(`🎯 ${createIteration ? 'Creating new iteration' : 'Modifying current prototype'}`);
    
    const result = await runCommand('claude', [
      '-p', prompt,
      '--verbose',
      '--output-format', 'stream-json', 
      '--permission-mode', 'acceptEdits'
    ]);
    
    return NextResponse.json({
      success: true,
      message: `${createIteration ? 'Iteration created' : 'Prototype modified'}`,
      output: result.stdout,
      error: result.stderr,
      iterationCreated: createIteration
    });
    
  } catch (error) {
    console.error('❌ Error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

function runCommand(command: string, args: string[]): Promise<{stdout: string, stderr: string}> {
  return new Promise((resolve, reject) => {
    console.log(`🚀 Running: ${command} ${args.join(' ')}`);
    
    const process = spawn(command, args, {
      stdio: ["inherit", "pipe", "pipe"],
    });
    let stdout = '';
    let stderr = '';
    
    process.stdout.on('data', (data) => {
      const chunk = data.toString();
      stdout += chunk;
      console.log('📤 stdout:', chunk.trim());
    });
    
    process.stderr.on('data', (data) => {
      const chunk = data.toString();
      stderr += chunk;
      console.log('⚠️  stderr:', chunk.trim());
    });
    
    process.on('close', (code) => {
      console.log(`🏁 Process closed with code: ${code}`);
      resolve({ stdout, stderr });
    });
    
    process.on('error', (error) => {
      console.log('❌ Process error:', error.message);
      reject(error);
    });
  });
}