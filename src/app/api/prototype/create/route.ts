import { NextRequest } from 'next/server';
import { spawn } from 'child_process';

export async function POST(request: NextRequest) {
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

  const stream = new ReadableStream({
    start(controller) {
      const prompt = `/prototype "${idea.trim()}"`;
      
      console.log(`🚀 Starting prototype creation: claude ${['-p', prompt, '--verbose', '--output-format', 'stream-json', '--permission-mode', 'acceptEdits'].join(' ')}`);

      const process = spawn('claude', [
        '-p', prompt,
        '--verbose',
        '--output-format', 'stream-json', 
        '--permission-mode', 'acceptEdits'
      ], {
        stdio: ["inherit", "pipe", "pipe"],
      });

      const sendMessage = (type: string, content: string) => {
        const message = JSON.stringify({
          type,
          content,
          timestamp: Date.now()
        });
        controller.enqueue(`data: ${message}\n\n`);
      };

      // Send initial message
      sendMessage('start', 'Creating your prototype...');

      process.stdout.on('data', (data) => {
        const chunk = data.toString();
        console.log('📤 stdout chunk:', chunk.trim());
        sendMessage('stdout', chunk);
      });

      process.stderr.on('data', (data) => {
        const chunk = data.toString();
        console.log('⚠️  stderr chunk:', chunk.trim());
        sendMessage('stderr', chunk);
      });

      process.on('close', (code) => {
        console.log(`🏁 Prototype creation completed with code: ${code}`);
        if (code === 0) {
          sendMessage('success', 'Prototype created successfully! Redirecting to your new prototype...');
        } else {
          sendMessage('error', `Prototype creation failed with exit code: ${code}`);
        }
        controller.close();
      });

      process.on('error', (error) => {
        console.log('❌ Process error:', error.message);
        sendMessage('error', `Process error: ${error.message}`);
        controller.close();
      });
    }
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}