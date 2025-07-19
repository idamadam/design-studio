import { NextRequest } from 'next/server';
import { spawn } from 'child_process';

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { conceptId = 'ai-human-support', version = 'v5', feedback = 'test feedback', createIteration = false } = body;

  const stream = new ReadableStream({
    start(controller) {
      // Determine the prompt based on whether we want to create a new iteration
      const prompt = createIteration 
        ? `/iteration "${conceptId}/${version} ${feedback}"`  // Creates new iteration
        : `"${conceptId}/${version} ${feedback}"`;           // Modifies current prototype
      
      console.log(`🚀 Starting streaming command (${createIteration ? 'creating iteration' : 'modifying prototype'}): claude ${['-p', prompt, '--verbose', '--output-format', 'stream-json', '--permission-mode', 'acceptEdits'].join(' ')}`);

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
      sendMessage('start', 'Command started...');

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
        console.log(`🏁 Process closed with code: ${code}`);
        sendMessage('end', `Process completed with exit code: ${code}`);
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